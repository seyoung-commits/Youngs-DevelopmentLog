package com.young.inablink.game.dto;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.young.inablink.game.domain.Flash;

public record MoveRequest(Integer cell, List<Integer> cells) {

    public List<Integer> validatedCells() {
        if ((cell == null) == (cells == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send either cell or cells.");
        }
        List<Integer> input = cell == null ? cells : List.of(cell);
        if (input.isEmpty() || input.size() > 2 || input.stream().distinct().count() != input.size()
                || input.stream().anyMatch(value -> value == null || value < 1 || value > Flash.CELL_COUNT)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Send one or two different cells from 1 to 9.");
        }
        return List.copyOf(input);
    }
}
