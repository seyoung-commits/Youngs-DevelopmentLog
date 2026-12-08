package com.young.inablink.game.service;

import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.game.domain.Game;
import com.young.inablink.game.dto.GameStartResponse;
import com.young.inablink.game.dto.MoveRequest;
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
    private final FlashSequenceGenerator flashes;

    public GameService(StageCatalog stages, GameRepository games, StoryProgressService storyProgress,
                       FlashSequenceGenerator flashes) {
        this.stages = stages;
        this.games = games;
        this.storyProgress = storyProgress;
        this.flashes = flashes;
    }

    public GameStartResponse start(String stageId, Long userId) {
        if (stageId == null || stageId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "stageId is required.");
        }

        StageDefinition stage = stages.find(stageId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Stage not found."));
        storyProgress.requireUnlocked(stage, userId);
        List<FlashStep> steps = flashes.generate(stage, ThreadLocalRandom.current());
        Game game = new Game(UUID.randomUUID(), stage, userId, steps);
        GameStartResponse response = new GameStartResponse(game.id(), stage.id(), FlashStep.flatten(steps),
                steps, game.progress());
        games.save(game);
        return response;
    }

    public MoveResponse press(UUID gameId, MoveRequest request, Long userId) {
        List<Integer> cells = validateInput(request);
        Game game = games.findById(gameId)
                .filter(candidate -> Objects.equals(candidate.userId(), userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Game not found."));

        try {
            Game.PressResult result = game.press(cells, () -> flashes.generate(game.stage(), ThreadLocalRandom.current()),
                    () -> storyProgress.recordClear(userId, game.stage().id()));
            Game.Progress progress = result.progress();
            String nextStageId = progress.phase() == Game.Phase.CLEARED ? game.stage().nextStageId() : null;
            List<FlashStep> nextSteps = result.nextSteps();
            return new MoveResponse(progress, nextStageId, nextSteps == null ? null : FlashStep.flatten(nextSteps),
                    nextSteps);
        } catch (Game.FinishedException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, exception.getMessage(), exception);
        }
    }

    private List<Integer> validateInput(MoveRequest request) {
        if ((request.cell() == null) == (request.cells() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send either cell or cells.");
        }
        List<Integer> cells = request.cell() == null ? request.cells() : List.of(request.cell());
        if (cells.isEmpty() || cells.size() > 2 || cells.stream().distinct().count() != cells.size()
                || cells.stream().anyMatch(cell -> cell == null || cell < 1 || cell > Flash.CELL_COUNT)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send one or two different cells from 1 to 9.");
        }
        return cells;
    }
}
