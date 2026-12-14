package com.young.inablink.game.repository;

import java.util.LinkedHashMap;
import java.util.UUID;

// Keep recent terminal responses available for retries, without retaining every
// abandoned game until server shutdown. Only this process's live turns are cached.
public final class RunCache<T> {
    private static final int LIMIT = 4096;
    private final LinkedHashMap<UUID, T> entries = new LinkedHashMap<>(64, 0.75f, true);

    public synchronized void put(UUID id, T run) {
        entries.put(id, run);
        if (entries.size() > LIMIT) entries.pollFirstEntry();
    }

    public synchronized T get(UUID id) {
        return entries.get(id);
    }
}
