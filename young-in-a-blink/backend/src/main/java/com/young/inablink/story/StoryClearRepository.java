package com.young.inablink.story;

import java.util.Optional;
import java.util.Set;

import org.springframework.context.annotation.Profile;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.young.inablink.auth.domain.UserAccount;
import com.young.inablink.auth.repository.UserAccountRepository;

@Repository
@Profile({"mysql", "local"})
public class StoryClearRepository {

    private final JdbcTemplate jdbc;
    private final UserAccountRepository accounts;

    public StoryClearRepository(JdbcTemplate jdbc, UserAccountRepository accounts) {
        this.jdbc = jdbc;
        this.accounts = accounts;
    }

    public Optional<Long> findUserId(String loginId) {
        return accounts.findByLoginId(loginId).map(UserAccount::getId);
    }

    public Set<String> clearedStageIds(long userId) {
        return Set.copyOf(jdbc.queryForList(
                "SELECT stage_id FROM story_stage_clears WHERE user_id = ?", String.class, userId));
    }

    public void saveClear(long userId, String stageId) {
        try {
            jdbc.update("INSERT INTO story_stage_clears (user_id, stage_id) VALUES (?, ?)", userId, stageId);
        } catch (DuplicateKeyException alreadyCleared) {
            // Replays preserve the first clear timestamp.
        }
    }
}
