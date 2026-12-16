package run.openbot.mobile.wear.core

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

internal fun JSONObject.present(key: String): Any? {
  val value = opt(key)
  return if (value == null || value == JSONObject.NULL) null else value
}

internal fun JSONObject.requiredString(key: String): String =
  present(key) as? String ?: throw JSONException("$key is not a string")

internal fun JSONObject.optionalString(key: String): String? =
  when (val value = present(key)) {
    null -> null
    is String -> value
    else -> throw JSONException("$key is not a string")
  }

internal fun JSONObject.requiredBoolean(key: String): Boolean =
  present(key) as? Boolean ?: throw JSONException("$key is not a boolean")

internal fun JSONObject.optionalBoolean(key: String): Boolean? =
  when (val value = present(key)) {
    null -> null
    is Boolean -> value
    else -> throw JSONException("$key is not a boolean")
  }

internal fun JSONObject.requiredDouble(key: String): Double =
  (present(key) as? Number)?.toDouble() ?: throw JSONException("$key is not a number")

internal fun JSONObject.optionalDouble(key: String): Double? =
  when (val value = present(key)) {
    null -> null
    is Number -> value.toDouble()
    else -> throw JSONException("$key is not a number")
  }

internal fun JSONObject.requiredInt(key: String): Int = integer(key, present(key)) ?: throw JSONException("$key is missing")

internal fun JSONObject.optionalInt(key: String): Int? = integer(key, present(key))

private fun integer(key: String, value: Any?): Int? {
  if (value == null) return null
  val number = value as? Number ?: throw JSONException("$key is not a number")
  val double = number.toDouble()
  if (double % 1.0 != 0.0 || double < Int.MIN_VALUE || double > Int.MAX_VALUE) throw JSONException("$key is not an integer")
  return double.toInt()
}

internal fun JSONObject.requiredObject(key: String): JSONObject =
  present(key) as? JSONObject ?: throw JSONException("$key is not an object")

internal fun JSONObject.optionalObject(key: String): JSONObject? =
  when (val value = present(key)) {
    null -> null
    is JSONObject -> value
    else -> throw JSONException("$key is not an object")
  }

internal fun JSONObject.requiredArray(key: String): JSONArray =
  present(key) as? JSONArray ?: throw JSONException("$key is not an array")

internal fun JSONObject.optionalArray(key: String): JSONArray? =
  when (val value = present(key)) {
    null -> null
    is JSONArray -> value
    else -> throw JSONException("$key is not an array")
  }

internal fun JSONArray.strings(): List<String> =
  (0 until length()).map { index -> get(index) as? String ?: throw JSONException("item $index is not a string") }

internal fun <T> JSONArray.objects(decode: (JSONObject) -> T): List<T> =
  (0 until length()).map { index -> decode(get(index) as? JSONObject ?: throw JSONException("item $index is not an object")) }

internal fun JSONObject.stringMap(): Map<String, String> =
  keys().asSequence().associateWith { key -> get(key) as? String ?: throw JSONException("$key is not a string") }

internal fun JSONObject.requiredStringMap(key: String): Map<String, String> = requiredObject(key).stringMap()

internal fun JSONObject.optionalStringMap(key: String): Map<String, String>? = optionalObject(key)?.stringMap()

internal fun JSONObject.putOptional(key: String, value: Any?): JSONObject {
  if (value != null) put(key, value)
  return this
}

internal fun stringArray(values: List<String>): JSONArray = JSONArray().also { array -> values.forEach { array.put(it) } }

internal fun stringObject(values: Map<String, String>): JSONObject =
  JSONObject().also { json -> values.forEach { (key, value) -> json.put(key, value) } }
