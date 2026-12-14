package com.young.inablink;

import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import com.young.inablink.auth.repository.UserAccountRepository;
import com.young.inablink.record.RecordScoreRepository;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles({"local","test"})
class AccountFlowTests {
    @LocalServerPort int port;
    @Autowired UserAccountRepository users;
    @Autowired PasswordEncoder encoder;
    @Autowired RecordScoreRepository records;
    private final ObjectMapper json = new ObjectMapper();

    private final class Client {
        private final HttpClient http = HttpClient.newBuilder().cookieHandler(new CookieManager()).build();
        JsonNode request(String path, String body, int status, boolean csrf) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/" + path));
            if (body != null) {
                if (csrf) {
                    var token = get("auth/csrf");
                    builder.header(token.get("headerName").asString(), token.get("token").asString());
                }
                builder.header("Content-Type", path.equals("auth/login")
                        ? "application/x-www-form-urlencoded" : "application/json");
                builder.POST(HttpRequest.BodyPublishers.ofString(body));
            }
            var response = http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            assertEquals(status, response.statusCode(), path);
            return response.body().isBlank() ? null : json.readTree(response.body());
        }
        JsonNode get(String path) throws Exception { return request(path, null, 200, false); }
        JsonNode post(String path, String body, int status) throws Exception {
            return request(path, body, status, true);
        }
    }

    @Test
    void sessionsProgressAndPrivateScores() throws Exception {
        var a = new Client();
        var b = new Client();
        String pass = UUID.randomUUID().toString();
        String fields = "{\"loginId\":\"Duck_A\",\"nickname\":\"  별오리  \",\"password\":\"" + pass + "\"}";
        a.request("auth/me", null, 401, false);
        a.request("auth/register", fields, 403, false);
        a.post("auth/register", "{\"loginId\":\"Duck_A\",\"nickname\":\"  별오리  \",\"password\":\"short\"}", 400);
        a.post("auth/register", fields.replace("별오리"," "), 400);
        var profile = a.post("auth/register", fields, 201);
        assertEquals("별오리", profile.get("nickname").asString());
        assertEquals("duck_a", profile.get("loginId").asString());
        assertFalse(profile.toString().contains(pass));
        assertFalse(profile.has("passwordHash"));
        b.post("auth/register", fields.replace("Duck_A","duck_a"), 409);
        b.post("auth/register", fields.replace("Duck_A","Duck_B"), 201);
        var first = users.findByLoginId("duck_a").orElseThrow();
        var second = users.findByLoginId("duck_b").orElseThrow();
        assertTrue(first.getPasswordHash().startsWith("{pbkdf2-v1}"));
        assertNotEquals(first.getPasswordHash(), second.getPasswordHash());
        assertTrue(encoder.matches(pass, first.getPasswordHash()));
        assertTrue(encoder.matches(pass, Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8().encode(pass)));
        String login = "loginId=Duck_A&password=" + pass;
        a.post("auth/login", login+"x", 401);
        a.post("auth/login", login, 204);
        b.post("auth/login", login.replace("Duck_A","Duck_B"), 204);
        assertEquals("duck_a",a.get("auth/me").get("loginId").asString());
        String stage2 = "{\"stageId\":\"1-2\"}";
        a.post("games",stage2,403);
        var game = a.post("games","{\"stageId\":\"1-1\"}",201);
        String move = "games/" + game.get("gameId").asString() + "/moves";
        b.post(move,"{\"cells\":[1]}",404);
        var steps = game.get("steps");
        JsonNode result = null;
        for (int play=0; play<3; play++) {
            for (var step:steps) {
                result = a.post(move,"{\"cells\":" + step.get("cells") + "}",200);
            }
            steps = result.get("nextSteps");
        }
        assertEquals("CLEARED",result.get("progress").get("phase").asString());
        assertTrue(a.get("story/stages").get(1).get("unlocked").asBoolean());
        assertFalse(b.get("story/stages").get(1).get("unlocked").asBoolean());
        assertEquals(120L,records.saveBest(first.getId(),120,1));
        var when = records.leaderboard().getFirst().achievedAt();
        assertEquals(120L,records.saveBest(first.getId(),120,2));
        assertEquals(when,records.leaderboard().getFirst().achievedAt());
        assertEquals(120L,records.saveBest(first.getId(),80,1));
        assertEquals(240L,records.saveBest(second.getId(),240,2));
        a.post("auth/logout","{}",204);
        a.request("auth/me",null,401,false);
        var board = a.get("leaderboard");
        assertEquals(240,board.get(0).get("score").asInt());
        assertFalse(board.toString().contains("duck_a"));
        a.post("auth/login",login,204);
        assertTrue(a.get("story/stages").get(0).get("cleared").asBoolean());
        a.post("auth/nickname", "{\"nickname\":\"  \"}", 400);
        var renamed = a.post("auth/nickname", "{\"nickname\":\"달오리\"}", 200);
        assertEquals("달오리", renamed.get("nickname").asString());
        assertEquals(120, renamed.get("bestScore").asInt());
        assertEquals(1, renamed.get("clearedStages").asInt());
        assertEquals("달오리", b.get("leaderboard").get(1).get("nickname").asString());
        assertEquals("별오리", b.get("auth/me").get("nickname").asString());
    }
}
