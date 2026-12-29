package com.typinggame.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/leaderboard")
public class LeaderboardController {
    public record Entry(String name, int wpm, double accuracy, String mode, LocalDate date) {}
    private final ObjectMapper json;
    private final Path file = Path.of(System.getProperty("typerush.board", "leaderboard.jsonl"));
    private static final ZoneId ZONE = ZoneId.of("Asia/Dhaka");
    private static final Comparator<Entry> ORDER = Comparator.comparingInt(Entry::wpm)
            .thenComparingDouble(Entry::accuracy).reversed();

    public LeaderboardController(ObjectMapper json) {
        this.json = json;
    }

    @PostMapping
    public synchronized Entry submit(@RequestBody Entry input) throws IOException {
        String name = input.name() == null ? "" : input.name().strip();
        if (!name.matches("[\\p{L}\\p{M}\\p{N} _.-]{1,24}") ||
                !Double.isFinite(input.accuracy()) || input.wpm() <= 0 || input.accuracy() < 0 || input.accuracy() > 100 ||
                !("Practice".equals(input.mode()) || "Code".equals(input.mode()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        Entry score = new Entry(name, input.wpm(), input.accuracy(), input.mode(), LocalDate.now(ZONE));
        Files.writeString(file, json.writeValueAsString(score) + "\n",
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        return score;
    }

    synchronized void recordRace(Map<String, Integer> progress, Map<String, Double> accuracy,
                                 long elapsed, long finishedAt) throws IOException {
        var date = Instant.ofEpochMilli(finishedAt).atZone(ZONE).toLocalDate();
        var rows = new StringBuilder();
        for (var player : progress.entrySet()) {
            String name = player.getKey();
            int wpm = (int) Math.round(player.getValue() * 12000.0 / elapsed);
            if (wpm <= 0) continue;
            Entry entry = new Entry(name, wpm, accuracy.get(name), "Multiplayer", date);
            rows.append(json.writeValueAsString(entry)).append('\n');
        }
        Files.writeString(file, rows, StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    @GetMapping
    public synchronized Map<String, List<Entry>> rankings() throws IOException {
        var today = LocalDate.now(ZONE);
        var monday = today.with(DayOfWeek.MONDAY);
        var weekly = new HashMap<String, Entry>();
        var daily = new HashMap<String, Entry>();
        var lifetime = new HashMap<String, Entry>();
        if (Files.exists(file)) {
            try (var reader = Files.newBufferedReader(file)) {
                String line;
                while ((line = reader.readLine()) != null) {
                    Entry score = json.readValue(line, Entry.class);
                    String key = score.name().toLowerCase(Locale.ROOT);
                    lifetime.merge(key, score, java.util.function.BinaryOperator.minBy(ORDER));
                    if (!score.date().isBefore(monday) && !score.date().isAfter(today)) {
                        weekly.merge(key, score, java.util.function.BinaryOperator.minBy(ORDER));
                    }
                    if (today.equals(score.date())) {
                        daily.merge(key, score, java.util.function.BinaryOperator.minBy(ORDER));
                    }
                }
            }
        }
        return Map.of("today", top(daily), "week", top(weekly), "allTime", top(lifetime));
    }

    private List<Entry> top(Map<String, Entry> scores) {
        return scores.values().stream().sorted(ORDER.thenComparing(Entry::name)).toList();
    }
}