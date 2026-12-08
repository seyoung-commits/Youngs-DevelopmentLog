package com.young.inablink.game.controller;

import java.security.Principal;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.young.inablink.game.dto.GameStartRequest;
import com.young.inablink.game.dto.GameStartResponse;
import com.young.inablink.game.dto.MoveRequest;
import com.young.inablink.game.dto.MoveResponse;
import com.young.inablink.game.service.GameService;
import com.young.inablink.story.StoryProgressService;

@RestController
@RequestMapping("/api/games")
public class GameController {

    private final GameService games;
    private final StoryProgressService storyProgress;

    public GameController(GameService games, StoryProgressService storyProgress) {
        this.games = games;
        this.storyProgress = storyProgress;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GameStartResponse start(@RequestBody GameStartRequest request, Principal principal) {
        return games.start(request.stageId(), storyProgress.userId(principal));
    }

    @PostMapping("/{gameId}/moves")
    public MoveResponse press(@PathVariable UUID gameId, @RequestBody MoveRequest request, Principal principal) {
        return games.press(gameId, request.cell(), storyProgress.userId(principal));
    }
}
