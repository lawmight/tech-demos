package dev.techdemos.ota

object UpdateGate {
    private val lock = Any()
    private var running = false

    fun tryBegin(): Boolean {
        synchronized(lock) {
            if (running) return false
            running = true
            return true
        }
    }

    fun end() {
        synchronized(lock) {
            running = false
        }
    }
}
