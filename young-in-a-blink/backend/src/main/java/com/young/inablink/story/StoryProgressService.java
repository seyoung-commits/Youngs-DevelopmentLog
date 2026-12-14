package com.young.inablink.story;

import java.security.Principal;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StoryProgressService {

    private final StageCatalog stages;
    private final Optional<StoryClearRepository> clears;

    public StoryProgressService(StageCatalog stages, Optional<StoryClearRepository> clears) {
        this.stages = stages;
        this.clears = clears;
    }

    public Long userId(Principal principal) {
        if (principal == null || clears.isEmpty()) {
            return null;
        }
        return clears.orElseThrow().findUserId(principal.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Account not found."));
    }

    public List<StageStatus> listStages(Long userId) {
        Set<String> clearedStages = clearedStages(userId);
        return stages.list().stream()
                .map(stage -> new StageStatus(stage.id(), stage.rule(), stage.flashCount(), stage.boss(),
                        stage.nextStageId(), stage.requiredPlays(), clearedStages.contains(stage.id()),
                        isUnlocked(stage, clearedStages), stage.simultaneousSteps()))
                .toList();
    }

    public void requireUnlocked(StageDefinition stage, Long userId) {
        if (!isUnlocked(stage, clearedStages(userId))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Stage is locked.");
        }
    }

    public void recordClear(Long userId, String stageId) {
        if (userId != null) {
            clears.orElseThrow().saveClear(userId, stageId);
        }
    }

    private Set<String> clearedStages(Long userId) {
        return userId == null ? Set.of() : clears.orElseThrow().clearedStageIds(userId);
    }

    private boolean isUnlocked(StageDefinition stage, Set<String> clearedStages) {
        if (clears.isEmpty() || stage.equals(stages.list().getFirst()) || clearedStages.contains(stage.id())) {
            return true;
        }
        return stages.list().stream()
                .anyMatch(previous -> stage.id().equals(previous.nextStageId()) && clearedStages.contains(previous.id()));
    }

    public record StageStatus(
            String id, StageDefinition.Rule rule, int flashCount, boolean boss, String nextStageId,
            int requiredPlays, boolean cleared, boolean unlocked, int simultaneousSteps
    ) {
    }
}
