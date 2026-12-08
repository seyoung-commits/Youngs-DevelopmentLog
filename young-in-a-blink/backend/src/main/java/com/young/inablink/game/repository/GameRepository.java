package com.young.inablink.game.repository;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

import org.springframework.stereotype.Repository;

import com.young.inablink.game.domain.Game;

@Repository
public class GameRepository {

    private final ConcurrentMap<UUID, Game> games = new ConcurrentHashMap<>();

    public void save(Game game) {
        games.put(game.id(), game);
    }

    public Optional<Game> findById(UUID gameId) {
        return Optional.ofNullable(games.get(gameId));
    }
}
