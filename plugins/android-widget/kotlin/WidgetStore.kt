package __WIDGET_PACKAGE__

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar
import java.util.Locale

/**
 * 위젯이 읽고 쓰는 데이터 통로.
 *
 * 앱(React Native)은 `filesDir/widget/snapshot.json` 에 위젯 스냅샷 JSON(v3)을 그대로 써 둔다.
 * 위젯은 그 파일을 읽어 화면을 그리고, 탭으로 바뀐 체크는
 *   1) SharedPreferences 의 overlay (위젯 화면에 즉시 반영)
 *   2) `filesDir/widget/pending.json` (앱이 다음 실행 때 읽어 실제 기록에 합침)
 * 두 곳에 남긴다. 앱은 pending.json 을 읽은 뒤 지우고, 새 스냅샷을 쓰면서 overlay 는
 * `generatedAt` 이 달라지는 순간 자동으로 무시된다.
 */
internal object WidgetStore {

    private const val PREFS_NAME = "routine_widget_prefs"
    private const val KEY_OVERLAY = "overlay"
    private const val KEY_CACHE = "snapshot_cache"

    fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private fun widgetDir(context: Context): File =
        File(context.applicationContext.filesDir, "widget")

    fun snapshotFile(context: Context): File = File(widgetDir(context), "snapshot.json")

    fun pendingFile(context: Context): File = File(widgetDir(context), "pending.json")

    /**
     * 앱이 써 둔 스냅샷. 파일이 깨졌거나 쓰는 도중이면 마지막으로 성공한 사본을 쓴다.
     */
    fun readSnapshot(context: Context): JSONObject? {
        val file = snapshotFile(context)
        if (file.exists()) {
            val raw = try {
                file.readText()
            } catch (error: Exception) {
                null
            }
            if (!raw.isNullOrBlank()) {
                try {
                    val parsed = JSONObject(raw)
                    prefs(context).edit().putString(KEY_CACHE, raw).apply()
                    return parsed
                } catch (error: Exception) {
                    // 반쯤 쓰인 JSON — 캐시로 넘어간다.
                }
            }
        }
        val cached = prefs(context).getString(KEY_CACHE, null) ?: return null
        return try {
            JSONObject(cached)
        } catch (error: Exception) {
            null
        }
    }

    /** `allItems` 가 있으면 그걸, 없으면 `items` 를 쓴다 (규격별 상한 없이 그리기 위해) */
    fun itemsOf(payload: JSONObject?, key: String): JSONArray {
        if (payload == null) return JSONArray()
        return payload.optJSONArray(key) ?: payload.optJSONArray("items") ?: JSONArray()
    }

    fun findItem(payload: JSONObject?, routineId: String): JSONObject? {
        val items = itemsOf(payload, "allItems")
        for (index in 0 until items.length()) {
            val item = items.optJSONObject(index) ?: continue
            if (item.optString("id") == routineId) return item
        }
        return null
    }

    /** 위젯에서 누른 체크 상태 (없으면 null → 스냅샷 값 사용) */
    fun overlayDone(
        context: Context,
        generation: Long,
        dateKey: String,
        routineId: String,
    ): Boolean? {
        val overlay = readOverlay(context)
        val key = overlayKey(generation, dateKey, routineId)
        if (!overlay.has(key)) return null
        return overlay.optBoolean(key, false)
    }

    private fun overlayKey(generation: Long, dateKey: String, routineId: String): String =
        "$generation|$dateKey|$routineId"

    private fun readOverlay(context: Context): JSONObject {
        val raw = prefs(context).getString(KEY_OVERLAY, null) ?: return JSONObject()
        return try {
            JSONObject(raw)
        } catch (error: Exception) {
            JSONObject()
        }
    }

    private fun setOverlay(
        context: Context,
        generation: Long,
        dateKey: String,
        routineId: String,
        done: Boolean,
    ) {
        val overlay = readOverlay(context)
        val prefix = "$generation|"
        val stale = mutableListOf<String>()
        val keys = overlay.keys()
        while (keys.hasNext()) {
            val key = keys.next()
            if (!key.startsWith(prefix)) stale.add(key)
        }
        for (key in stale) overlay.remove(key)
        overlay.put(overlayKey(generation, dateKey, routineId), done)
        prefs(context).edit().putString(KEY_OVERLAY, overlay.toString()).apply()
    }

    /**
     * 위젯에서 항목을 눌렀을 때. 지금 상태를 뒤집고, 앱에 넘길 기록을 남긴다.
     */
    fun toggle(context: Context, routineId: String) {
        val snapshot = readSnapshot(context)
        val generation = snapshot?.optLong("generatedAt", 0L) ?: 0L
        val dateKey = WidgetDates.todayKey()
        val isToday = snapshot != null && snapshot.optString("todayKey") == dateKey

        val fromSnapshot = if (isToday) {
            findItem(snapshot?.optJSONObject("today"), routineId)
                ?.optBoolean("isCompletedToday", false) ?: false
        } else {
            false
        }
        val current = overlayDone(context, generation, dateKey, routineId) ?: fromSnapshot
        val next = !current

        setOverlay(context, generation, dateKey, routineId, next)
        appendPending(context, routineId, dateKey, next)
    }

    private fun appendPending(
        context: Context,
        routineId: String,
        dateKey: String,
        done: Boolean,
    ) {
        val file = pendingFile(context)
        val list = try {
            if (file.exists()) JSONArray(file.readText()) else JSONArray()
        } catch (error: Exception) {
            JSONArray()
        }
        list.put(
            JSONObject()
                .put("routineId", routineId)
                .put("dateKey", dateKey)
                .put("done", done)
                .put("at", System.currentTimeMillis()),
        )
        writeAtomically(file, list.toString())
    }

    /** 위젯 탭 기록은 앱이 지울 수 있으므로 임시 파일에 쓴 뒤 이름을 바꾼다 */
    fun writeAtomically(file: File, text: String) {
        try {
            val dir = file.parentFile ?: return
            dir.mkdirs()
            val temp = File(dir, file.name + ".tmp")
            temp.writeText(text)
            if (!temp.renameTo(file)) {
                file.writeText(text)
                temp.delete()
            }
        } catch (error: Exception) {
            // 기록을 잃어도 앱·위젯은 계속 동작한다.
        }
    }
}

/** 위젯용 날짜 계산 (기기 로컬 시간대, 월요일 시작 주 — 앱과 같은 규칙) */
internal object WidgetDates {

    private val KOREAN_WEEKDAYS =
        arrayOf("월요일", "화요일", "수요일", "목요일", "금요일", "토요일", "일요일")

    fun todayKey(): String = keyOf(Calendar.getInstance())

    /** `11월 25일 수요일` — 앱의 formatKoreanDate 와 같은 문구 (위젯 머리의 날짜 줄) */
    fun koreanDateLabel(): String {
        val calendar = Calendar.getInstance()
        val index = (calendar.get(Calendar.DAY_OF_WEEK) + 5) % 7
        return "${calendar.get(Calendar.MONTH) + 1}월 ${calendar.get(Calendar.DAY_OF_MONTH)}일 ${KOREAN_WEEKDAYS[index]}"
    }

    fun keyOf(calendar: Calendar): String = String.format(
        Locale.US,
        "%04d-%02d-%02d",
        calendar.get(Calendar.YEAR),
        calendar.get(Calendar.MONTH) + 1,
        calendar.get(Calendar.DAY_OF_MONTH),
    )

    /** 이번 주 월요일의 날짜 키 */
    fun weekStartKey(): String {
        val calendar = Calendar.getInstance()
        val offset = (calendar.get(Calendar.DAY_OF_WEEK) + 5) % 7
        calendar.add(Calendar.DAY_OF_YEAR, -offset)
        return keyOf(calendar)
    }

    /** 오늘이 주 안에서 몇 번째인지 (월=0 … 일=6) */
    fun weekdayIndex(): Int = (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) + 5) % 7
}
