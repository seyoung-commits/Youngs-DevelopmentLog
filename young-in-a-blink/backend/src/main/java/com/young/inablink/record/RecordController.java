package com.young.inablink.record;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.young.inablink.game.dto.MoveRequest;
import com.young.inablink.story.StoryProgressService;

@RestController
@RequestMapping("/api")
public class RecordController {

    private final RecordService records;
    private final StoryProgressService players;

    public RecordController(RecordService records, StoryProgressService players) {
        this.records = records;
        this.players = players;
    }

    @GetMapping("/leaderboard")
    public List<RecordScoreRepository.RankingEntry> leaderboard() {
        return records.leaderboard();
    }

    @PostMapping("/record/games")
    @ResponseStatus(HttpStatus.CREATED)
    public RecordRun.Snapshot start(Principal principal) {
        return records.start(players.userId(principal));
    }

    @PostMapping("/record/games/{id}/ready")
    public RecordRun.Snapshot ready(@PathVariable UUID id, @RequestBody RecordRun.Turn turn, Principal principal) {
        requireTurn(turn);
        return records.play(id, players.userId(principal), run -> run.ready(turn));
    }

    @PostMapping("/record/games/{id}/moves")
    public RecordRun.Snapshot move(@PathVariable UUID id, @RequestBody RecordMove request, Principal principal) {
        RecordRun.Turn turn = new RecordRun.Turn(request.round(), request.phase());
        requireTurn(turn);
        List<Integer> cells = new MoveRequest(null, request.cells()).validatedCells();
        return records.play(id, players.userId(principal), run -> run.move(turn, cells));
    }

    @PostMapping("/record/games/{id}/timeout")
    public RecordRun.Snapshot timeout(@PathVariable UUID id, @RequestBody RecordRun.Turn turn, Principal principal) {
        requireTurn(turn);
        return records.play(id, players.userId(principal), run -> run.timeout(turn));
    }

    @PostMapping("/record/games/{id}/quit")
    public RecordRun.Snapshot quit(@PathVariable UUID id, Principal principal) {
        return records.play(id, players.userId(principal), RecordRun::quit);
    }

    private void requireTurn(RecordRun.Turn turn) {
        if (turn.round() < 1 || turn.phase() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Round and input phase are required.");
        }
    }

    public record RecordMove(int round, RecordRun.Phase phase, List<Integer> cells) {
    }
}
