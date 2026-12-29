package com.typinggame.api;

import com.typinggame.engine.TypingEngine;
import jakarta.servlet.http.HttpSession;
import java.security.SecureRandom;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/play")
public class RaceController {
    private final TypingEngine engine;
    private final Random random = new SecureRandom();
    private final Map<String, Room> rooms = new HashMap<>();

    private final LeaderboardController leaderboard;

    public RaceController(TypingEngine engine, LeaderboardController leaderboard) {
        this.engine = engine;
        this.leaderboard = leaderboard;
    }

    static class Room {
        String code, text, winner = "";
        boolean open, ranked;
        Map<String, Double> accuracy = new HashMap<>();
        long start, ended;
        Map<String, Long> seen = new LinkedHashMap<>();
        Map<String, Integer> progress = new LinkedHashMap<>();

        void finish(String name, long now) {
            winner = name;
            ended = now;
        }
    }

    public record Command(String action, String code, String typed, int attempts, int mistakes) {}

    @PostMapping(value="/race", consumes="application/json")
    public synchronized Map<String,Object> race(HttpSession session, @RequestBody Command cmd) throws java.io.IOException {
        String name = (String) session.getAttribute("player");
        if (name == null) throw new ResponseStatusException(UNAUTHORIZED);
        long now = System.currentTimeMillis();
        rooms.values().removeIf(r -> r.ended > 0 ? now - r.ended > 120000 :
                r.seen.values().stream().allMatch(t -> now - t > 30000));
        for (Room r : rooms.values()) {
            if (r.start == 0 || r.ended != 0) continue;
            for (var entry : r.seen.entrySet()) {
                if (now - entry.getValue() > 30000) {
                    r.finish(opponent(r, entry.getKey()), now);
                    break;
                }
            }
        }
        String action = Objects.toString(cmd.action(), "");
        Room room = rooms.get(cmd.code());
        if (Set.of("quick", "create", "join").contains(action)) {
            for (Room r : rooms.values()) {
                if (r.ended == 0 && r.seen.containsKey(name)) return view(r, now);
            }
            if (action.equals("join")) {
                if (room == null || room.start != 0) throw new ResponseStatusException(NOT_FOUND);
            } else {
                room = action.equals("quick") ? rooms.values().stream()
                        .filter(r -> r.open && r.start == 0).findFirst().orElse(null) : null;
                if (room == null) {
                    room = new Room();
                    do {
                        room.code = Integer.toString(100000 + random.nextInt(900000));
                    } while (rooms.containsKey(room.code));
                    room.open = action.equals("quick");
                    room.text = engine.getRandomWords(25).stream().map(w -> w.getText())
                            .collect(Collectors.joining(" "));
                    rooms.put(room.code, room);
                }
            }
            room.seen.put(name, now);
            room.progress.put(name, 0);
            if (room.seen.size() == 2) room.start = now + 4000;
        } else {
            if (room == null || !room.seen.containsKey(name)) throw new ResponseStatusException(NOT_FOUND);
            if (action.equals("leave")) {
                if (room.start == 0) rooms.remove(room.code);
                else if (room.ended == 0) room.finish(opponent(room, name), now);
                return Map.of();
            }
            room.seen.put(name, now);
            if (room.ended == 0 && room.start > 0 && now > room.start && cmd.typed() != null) {
                String typed = cmd.typed();
                int i = 0;
                while (i < typed.length() && i < room.text.length() &&
                        typed.charAt(i) == room.text.charAt(i)) i++;
                room.progress.put(name, i);
                int attempts = Math.max(typed.length(), cmd.attempts());
                int mismatches = 0;
                for (int pos = i; pos < typed.length(); pos++) {
                    if (pos >= room.text.length() || typed.charAt(pos) != room.text.charAt(pos)) mismatches++;
                }
                int errors = Math.min(attempts, Math.max(mismatches, cmd.mistakes()));
                room.accuracy.put(name, attempts == 0 ? 0.0 :
                        Math.round(1000.0 * (attempts - errors) / attempts) / 10.0);
                if (room.text.equals(typed)) {
                    leaderboard.recordRace(room.progress, room.accuracy, now - room.start, now);
                    room.ranked = true;
                    room.finish(name, now);
                }
            }
        }
        return view(room, now);
    }

    private String opponent(Room room, String name) {
        return room.seen.keySet().stream().filter(n -> !n.equals(name)).findFirst().orElseThrow();
    }

    private Map<String,Object> view(Room r, long now) {
        long elapsed = r.start == 0 ? 0 : (r.ended == 0 ? now : r.ended) - r.start;
        return Map.of("code", r.code, "text", r.text, "progress", new LinkedHashMap<>(r.progress),
                "ranked", r.ranked, "accuracy", new HashMap<>(r.accuracy),
                "waiting", r.start == 0, "elapsed", elapsed, "winner", r.winner);
    }
}