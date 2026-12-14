package com.young.inablink.game.dto;

import java.util.List;
import java.util.UUID;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.game.domain.Game;

public record GameStartResponse(
        UUID gameId,
        String stageId,
        List<Flash> sequence,
        List<FlashStep> steps,
        Game.Progress progress
) {
}
