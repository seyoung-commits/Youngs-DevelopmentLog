package com.young.inablink.record;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.young.inablink.game.service.FlashSequenceGenerator;

@Service
public class RecordService {

    private final FlashSequenceGenerator flashes;
    private final Optional<RecordScoreRepository> scores;
    private final ConcurrentHashMap<UUID, RecordRun> runs = new ConcurrentHashMap<>();

    public RecordService(FlashSequenceGenerator flashes, Optional<RecordScoreRepository> scores) {
        this.flashes = flashes;
        this.scores = scores;
    }

    public RecordRun.Snapshot start(Long userId) {
        UUID id = UUID.randomUUID();
        RecordRun run = new RecordRun(id, userId, stage -> flashes.generate(stage, ThreadLocalRandom.current()),
                System::nanoTime, (score, rounds) -> saveBest(userId, score, rounds));
        runs.put(id, run);
        return run.start();
    }

    public RecordRun.Snapshot play(UUID id, Long userId, Function<RecordRun, RecordRun.Snapshot> action) {
        RecordRun run = runs.get(id);
        if (run == null || !Objects.equals(run.userId(), userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Record game not found.");
        }
        try {
            return action.apply(run);
        } catch (RecordRun.InvalidTurn exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, exception.getMessage(), exception);
        }
    }

    public List<RecordScoreRepository.RankingEntry> leaderboard() {
        return scores.map(RecordScoreRepository::leaderboard).orElseGet(List::of);
    }

    private Long saveBest(Long userId, long score, int rounds) {
        return userId == null ? null : scores.orElseThrow().saveBest(userId, score, rounds);
    }
}
