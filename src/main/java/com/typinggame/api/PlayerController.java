package com.typinggame.api;

import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@RestController
@RequestMapping("/api/play")
public class PlayerController {
    public record Credentials(String name, String password) {}
    private final Path directory = Path.of(System.getProperty("typerush.accounts",
            System.getProperty("user.home") + "/.typerush/accounts"));

    private byte[] derive(String password, byte[] salt) throws GeneralSecurityException {
        var spec = new PBEKeySpec(password.toCharArray(), salt, 600000, 256);
        return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
    }

    @PostMapping(value="/{action:login|register}", consumes="application/json")
    public Map<String,String> signIn(@PathVariable("action") String action, @RequestBody Credentials form,
            HttpSession session, jakarta.servlet.http.HttpServletRequest request)
            throws IOException, GeneralSecurityException {
        String name = Objects.toString(form.name(), "").strip();
        if (!name.matches("[a-zA-Z0-9_]{3,20}") || form.password() == null ||
                form.password().length() < 8 || form.password().length() > 128 || form.password().isBlank())
            throw new ResponseStatusException(BAD_REQUEST);
        Files.createDirectories(directory);
        Path file = directory.resolve("player-" + name.toLowerCase(Locale.ROOT));
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        if (action.equals("register")) {
            var encoder = Base64.getEncoder();
            try {
                Files.write(file, List.of(name, encoder.encodeToString(salt),
                    encoder.encodeToString(derive(form.password(), salt))), StandardOpenOption.CREATE_NEW);
            } catch (FileAlreadyExistsException e) {
                throw new ResponseStatusException(CONFLICT);
            }
        } else {
            var saved = Files.exists(file) ? Files.readAllLines(file) : List.<String>of();
            var decoder = Base64.getDecoder();
            if (!saved.isEmpty()) salt = decoder.decode(saved.get(1));
            byte[] hash = derive(form.password(), salt);
            if (saved.isEmpty() || !MessageDigest.isEqual(hash, decoder.decode(saved.get(2))))
                throw new ResponseStatusException(UNAUTHORIZED);
            name = saved.get(0);
        }
        request.changeSessionId();
        session.setAttribute("player", name);
        return Map.of("name", name);
    }

    @GetMapping("/me")
    public Map<String,String> me(HttpSession session) {
        return Map.of("name", Objects.toString(session.getAttribute("player"), ""));
    }

    @PostMapping(value="/logout", consumes="application/json")
    public void logout(HttpSession session) {
        session.invalidate();
    }
}