package com.young.inablink.game.dto;

import java.util.List;

import com.young.inablink.game.domain.Flash;
import com.young.inablink.game.domain.FlashStep;
import com.young.inablink.game.domain.Game;

public record MoveResponse(Game.Progress progress, String nextStageId, List<Flash> nextSequence, List<FlashStep> nextSteps) {
}
