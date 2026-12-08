package com.young.inablink.game.dto;

import java.util.List;

public record MoveRequest(Integer cell, List<Integer> cells) {
}
