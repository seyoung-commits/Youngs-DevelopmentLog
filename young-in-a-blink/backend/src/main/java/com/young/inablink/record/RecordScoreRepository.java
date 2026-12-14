package com.young.inablink.record;

import java.time.Instant;
import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
@Profile({"mysql", "local"})
public class RecordScoreRepository {

    private final JdbcTemplate jdbc;

    public RecordScoreRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public Long saveBest(long userId, long score, int clearedRounds) {
        // Serialize concurrent submissions from the same account, including its first score.
        jdbc.queryForObject("SELECT id FROM users WHERE id = ? FOR UPDATE", Long.class, userId);
        var previous = jdbc.queryForList(
                "SELECT score FROM record_best_scores WHERE user_id = ?", Long.class, userId);
        if (previous.isEmpty()) {
            jdbc.update("INSERT INTO record_best_scores (user_id, score, cleared_rounds) VALUES (?, ?, ?)",
                    userId, score, clearedRounds);
        } else if (score > previous.getFirst()) {
            jdbc.update("""
                    UPDATE record_best_scores SET score = ?, cleared_rounds = ?, achieved_at = CURRENT_TIMESTAMP(6)
                    WHERE user_id = ?
                    """, score, clearedRounds, userId);
        } else {
            return previous.getFirst();
        }
        return score;
    }

    public List<RankingEntry> leaderboard() {
        return jdbc.query("""
                SELECT users.nickname, best.score, best.cleared_rounds, best.achieved_at
                FROM record_best_scores best
                JOIN users ON users.id = best.user_id
                ORDER BY best.score DESC, best.achieved_at ASC, best.user_id ASC
                LIMIT 20
                """, (row, index) -> new RankingEntry(index + 1, row.getString("nickname"),
                row.getLong("score"), row.getInt("cleared_rounds"), row.getTimestamp("achieved_at").toInstant()));
    }

    public record RankingEntry(int rank, String nickname, long score, int clearedRounds, Instant achievedAt) {
    }
}
