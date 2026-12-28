package dev.techdemos.ota

data class VersionManifest(
    val versionCode: Int,
    val versionName: String,
    val sha: String,
    val apkUrl: String,
    val builtAt: String,
)

fun parseVersionManifest(json: String): VersionManifest {
    val fields = parseFlatJsonObject(json)
    return VersionManifest(
        versionCode = fields.requireInt("versionCode"),
        versionName = fields.requireString("versionName"),
        sha = fields.requireString("sha"),
        apkUrl = fields.requireString("apkUrl"),
        builtAt = fields.requireString("built_at"),
    )
}

fun isNewer(localVersionCode: Int, remote: VersionManifest): Boolean {
    return remote.versionCode > localVersionCode
}

private fun Map<String, JsonValue>.requireString(key: String): String {
    val value = this[key] ?: throw IllegalArgumentException("missing $key")
    return when (value) {
        is JsonValue.Str -> value.value
        is JsonValue.Num -> throw IllegalArgumentException("$key must be a string")
    }
}

private fun Map<String, JsonValue>.requireInt(key: String): Int {
    val value = this[key] ?: throw IllegalArgumentException("missing $key")
    return when (value) {
        is JsonValue.Num -> value.value
        is JsonValue.Str -> throw IllegalArgumentException("$key must be a number")
    }
}

private sealed class JsonValue {
    data class Str(val value: String) : JsonValue()
    data class Num(val value: Int) : JsonValue()
}

private fun parseFlatJsonObject(json: String): Map<String, JsonValue> {
    val text = json.trim()
    if (!text.startsWith("{") || !text.endsWith("}")) {
        throw IllegalArgumentException("version.json must be an object")
    }
    val body = text.substring(1, text.length - 1).trim()
    if (body.isEmpty()) {
        return emptyMap()
    }
    val fields = linkedMapOf<String, JsonValue>()
    var i = 0
    while (i < body.length) {
        i = skipWs(body, i)
        if (i >= body.length) break
        val key = readString(body, i)
        i = skipWs(body, key.next)
        if (i >= body.length || body[i] != ':') {
            throw IllegalArgumentException("expected ':' after key")
        }
        i = skipWs(body, i + 1)
        val parsed = readValue(body, i)
        fields[key.value] = parsed.value
        i = skipWs(body, parsed.next)
        if (i < body.length) {
            if (body[i] != ',') {
                throw IllegalArgumentException("expected ',' between fields")
            }
            i += 1
        }
    }
    return fields
}

private data class Read<T>(val value: T, val next: Int)

private fun skipWs(text: String, start: Int): Int {
    var i = start
    while (i < text.length && text[i].isWhitespace()) i += 1
    return i
}

private fun readString(text: String, start: Int): Read<String> {
    if (start >= text.length || text[start] != '"') {
        throw IllegalArgumentException("expected string")
    }
    val out = StringBuilder()
    var i = start + 1
    while (i < text.length) {
        val c = text[i]
        when (c) {
            '"' -> return Read(out.toString(), i + 1)
            '\\' -> {
                if (i + 1 >= text.length) throw IllegalArgumentException("unterminated escape")
                val escaped = text[i + 1]
                if (escaped == 'u') {
                    if (i + 5 >= text.length) throw IllegalArgumentException("unterminated unicode escape")
                    val hex = text.substring(i + 2, i + 6)
                    val code = hex.toIntOrNull(16)
                        ?: throw IllegalArgumentException("invalid unicode escape")
                    out.append(code.toChar())
                    i += 6
                } else {
                    out.append(
                        when (escaped) {
                            '"', '\\', '/' -> escaped
                            'b' -> '\b'
                            'f' -> '\u000C'
                            'n' -> '\n'
                            'r' -> '\r'
                            't' -> '\t'
                            else -> throw IllegalArgumentException("invalid escape")
                        },
                    )
                    i += 2
                }
            }
            else -> {
                out.append(c)
                i += 1
            }
        }
    }
    throw IllegalArgumentException("unterminated string")
}

private fun readValue(text: String, start: Int): Read<JsonValue> {
    if (start >= text.length) throw IllegalArgumentException("expected value")
    if (text[start] == '"') {
        val parsed = readString(text, start)
        return Read(JsonValue.Str(parsed.value), parsed.next)
    }
    var i = start
    if (text[i] == '-') i += 1
    val digitsStart = i
    while (i < text.length && text[i].isDigit()) i += 1
    if (i == digitsStart) throw IllegalArgumentException("expected string or number")
    val number = text.substring(start, i).toInt()
    return Read(JsonValue.Num(number), i)
}
