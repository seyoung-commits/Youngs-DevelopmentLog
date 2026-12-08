package com.young.inablink.record;

import java.time.Instant;
import java.util.List;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
@Profile("mysql")
public class RecordScoreRepository {

    private final JdbcTemplate jdbc;

    public RecordScoreRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Long saveBest(long userId, long score, int clearedRounds) {
        jdbc.update("""
                INSERT INTO record_best_scores (user_id, score, cleared_rounds, achieved_at)
                VALUES (?, ?, ?, CURRENT_TIMESTAMP(6)) AS candidate
                ON DUPLICATE KEY UPDATE
                    cleared_rounds = IF(candidate.score > record_best_scores.score,
                                        candidate.cleared_rounds, record_best_scores.cleared_rounds),
                    achieved_at = IF(candidate.score > record_best_scores.score,
                                     candidate.achieved_at, record_best_scores.achieved_at),
                    score = GREATEST(record_best_scores.score, candidate.score)
                """, userId, score, clearedRounds);
        return jdbc.queryForObject("SELECT score FROM record_best_scores WHERE user_id = ?", Long.class, userId);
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
