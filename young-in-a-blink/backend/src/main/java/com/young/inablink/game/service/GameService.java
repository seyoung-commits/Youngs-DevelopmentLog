package com.young.inablink.game.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.Game;
import com.young.inablink.game.dto.GameStartResponse;
import com.young.inablink.game.dto.MoveResponse;
import com.young.inablink.game.repository.GameRepository;
import com.young.inablink.story.StageCatalog;
import com.young.inablink.story.StageDefinition;
import com.young.inablink.story.StoryProgressService;

@Service
public class GameService {

    private final StageCatalog stages;
    private final GameRepository games;
    private final StoryProgressService storyProgress;

    public GameService(StageCatalog stages, GameRepository games, StoryProgressService storyProgress) {
        this.stages = stages;
        this.games = games;
        this.storyProgress = storyProgress;
    }

    public GameStartResponse start(String stageId, Long userId) {
        if (stageId == null || stageId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "stageId is required.");
        }

        StageDefinition stage = stages.find(stageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stage not found."));
        storyProgress.requireUnlocked(stage, userId);
        Game game = new Game(UUID.randomUUID(), stage, userId, generateSequence(stage));
        GameStartResponse response = new GameStartResponse(game.id(), stage.id(), game.sequence(), game.progress());
        games.save(game);
        return response;
    }

    public MoveResponse press(UUID gameId, Integer cell, Long userId) {
        if (cell == null || cell < 1 || cell > Flash.CELL_COUNT) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "cell must be between 1 and 9.");
        }

        Game game = games.findById(gameId)
                .filter(candidate -> Objects.equals(candidate.userId(), userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Game not found."));

        try {
            Game.PressResult result = game.press(cell, () -> generateSequence(game.stage()),
                    () -> storyProgress.recordClear(userId, game.stage().id()));
            Game.Progress progress = result.progress();
            String nextStageId = progress.phase() == Game.Phase.CLEARED ? game.stage().nextStageId() : null;
            return new MoveResponse(progress, nextStageId, result.nextSequence());
        } catch (Game.FinishedException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, exception.getMessage(), exception);
        }
    }

    private List<Flash> generateSequence(StageDefinition stage) {
        ThreadLocalRandom random = ThreadLocalRandom.current();
        List<Flash> sequence = new ArrayList<>();
        boolean splitColors = stage.rule() == StageDefinition.Rule.COLOR_SPLIT;

        for (int index = 0; index < stage.flashCount(); index++) {
            Flash.Color color = splitColors && index % 2 == 0 ? Flash.Color.RED : Flash.Color.ORANGE;
            int cell = random.nextInt(1, Flash.CELL_COUNT + 1);
            sequence.add(new Flash(cell, color));
        }

        if (splitColors) {
            Collections.shuffle(sequence, random);
        }
        return sequence;
    }
}
