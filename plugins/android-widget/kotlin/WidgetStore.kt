package __WIDGET_PACKAGE__

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.Calendar
import java.util.Locale
import kotlin.math.max
import kotlin.math.min

/**
 * 위젯이 읽고 쓰는 데이터 통로.
 *
 * 앱(React Native)은 `filesDir/widget/snapshot.json` 에 위젯 스냅샷 JSON(v3)을 그대로 써 둔다.
 * 위젯은 그 파일을 읽어 화면을 그리고, 탭으로 바뀐 체크는
 *   1) snapshot.json 자체를 고쳐 쓴다 — 오늘 목록·달성률(주·월·연)·하루 목표 횟수를 함께 고쳐
 *      **두 위젯 모두** 앱을 열지 않아도 바로 바뀐다 (iOS MoaStore.toggle 과 같은 규칙)
 *   2) `filesDir/widget/pending.json` (앱이 다음 실행 때 읽어 실제 기록에 합침)
 * 두 곳에 남긴다. 앱은 pending.json 을 가져가 합친 뒤 새 스냅샷으로 덮어쓴다.
 */
internal object WidgetStore {

    private const val PREFS_NAME = "routine_widget_prefs"
    private const val KEY_OVERLAY = "overlay"
    private const val KEY_CACHE = "snapshot_cache"
    /** 캐시 내용의 서명(길이:해시) — 내용이 바뀔 때만 캐시를 다시 쓰기 위한 것 */
    private const val KEY_CACHE_SIG = "snapshot_cache_sig"
    /** 스냅샷 안에 위젯에서 바꾼 루틴 id 를 적어 두는 키 (앱이 새 스냅샷을 쓰면 사라진다) */
    private const val KEY_TOGGLED = "widgetToggled"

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
                    refreshCache(context, raw)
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

    /** 예전 버전이 쓰던 탭 overlay 를 지운다 (이제는 스냅샷을 직접 고친다) */
    private fun clearLegacyOverlay(context: Context) {
        val prefs = prefs(context)
        if (prefs.contains(KEY_OVERLAY)) prefs.edit().remove(KEY_OVERLAY).apply()
    }

    /** 스냅샷 내용의 서명 — 캐시를 다시 쓸지 정하는 데 쓴다 */
    private fun cacheSig(raw: String): String = "${raw.length}:${raw.hashCode()}"

    /**
     * 파일이 깨졌을 때 쓸 캐시 사본을 갱신한다. **내용이 바뀐 경우에만** 쓴다.
     * 예전에는 읽을 때마다·고칠 때마다 큰 스냅샷 문자열 전체를 SharedPreferences 에
     * 다시 써서, 위젯을 그리는 길과 탭 처리 길 양쪽에 디스크 쓰기가 끼어 있었다.
     */
    private fun refreshCache(context: Context, raw: String) {
        val prefs = prefs(context)
        val sig = cacheSig(raw)
        if (prefs.getString(KEY_CACHE_SIG, null) == sig) return
        prefs.edit().putString(KEY_CACHE, raw).putString(KEY_CACHE_SIG, sig).apply()
    }

    /** 고친 스냅샷을 파일에 쓴다 (캐시는 내용이 바뀐 경우에만 갱신) */
    private fun writeSnapshot(context: Context, root: JSONObject) {
        val text = root.toString()
        writeAtomically(snapshotFile(context), text)
        refreshCache(context, text)
    }

    /** 위젯에서 바꾼 루틴인지 — '완료 숨기기'에서도 방금 누른 항목은 체크된 채로 남긴다 */
    fun isWidgetToggled(snapshot: JSONObject?, routineId: String): Boolean =
        snapshot?.optJSONObject(KEY_TOGGLED)?.has(routineId) == true

    /**
     * 위젯에서 항목을 눌렀을 때 (오늘 위젯·달성률 위젯 공통).
     * 지금 상태를 뒤집어 스냅샷(오늘 목록·달성률·횟수)을 바로 고치고, 앱에 넘길 기록을 한 건 남긴다.
     *
     * 하루 목표 횟수 루틴은 누를 때마다 +1 — 달성 여부가 바뀔 때만 체크 표시를 바꾼다.
     * (`atMost` 는 0회부터 달성, 목표를 넘기는 순간 해제). 앱도 같은 기록을 +1 로 합친다.
     */
    fun toggle(context: Context, routineId: String) {
        clearLegacyOverlay(context)
        val dateKey = WidgetDates.todayKey()
        val weekday = WidgetDates.weekdayIndex()
        val weekStart = WidgetDates.weekStartKey()

        val root = readSnapshot(context)
        if (root == null) {
            // 스냅샷이 없으면 그릴 것도 없다 — 앱이 합칠 기록만 남긴다.
            appendPending(context, routineId, dateKey, true)
            return
        }
        val staleDay = root.optString("todayKey") != dateKey
        val staleWeek = root.optString("weekStart") != weekStart

        // 하루 목표 횟수 루틴
        var forced: Boolean? = null
        val counted = root.optJSONObject("counted")?.optJSONObject(routineId)
        if (counted != null) {
            val target = max(1, counted.optInt("target", 1))
            val atMost = counted.optString("mode") == "atMost"
            val before = if (counted.optString("day") == dateKey) counted.optInt("today", 0) else 0
            val after = min(99, before + 1)
            counted.put("today", after)
            counted.put("day", dateKey)
            val wasDone = if (atMost) before <= target else before >= target
            val nowDone = if (atMost) after <= target else after >= target
            if (wasDone == nowDone) {
                // 횟수만 올랐고 체크 표시는 그대로
                writeSnapshot(context, root)
                appendPending(context, routineId, dateKey, nowDone)
                return
            }
            forced = nowDone
        }

        val today = root.optJSONObject("today")
        if (staleDay) root.remove(KEY_TOGGLED)
        if (today != null) normalizeToday(today, staleDay, staleWeek)

        val inToday = findItem(today, routineId)?.optBoolean("isCompletedToday", false)
        val current = inToday
            ?: currentDoneInStats(root, routineId, dateKey, weekday, staleDay, staleWeek)
            ?: false
        val next = forced ?: !current

        if (next != current) {
            if (today != null && inToday != null) {
                patchToday(today, routineId, weekday, next)
                today.put("completedToday", max(0, today.optInt("completedToday", 0) + if (next) 1 else -1))
            }
            root.optJSONObject("stats")?.let {
                patchStats(it, routineId, dateKey, weekday, next, staleWeek)
            }
            root.optJSONObject("periods")?.let { periods ->
                val keys = periods.keys()
                while (keys.hasNext()) {
                    periods.optJSONObject(keys.next())?.let {
                        patchStats(it, routineId, dateKey, weekday, next, staleWeek)
                    }
                }
            }
            val toggled = root.optJSONObject(KEY_TOGGLED) ?: JSONObject()
            toggled.put(routineId, true)
            root.put(KEY_TOGGLED, toggled)
        }

        root.put("todayKey", dateKey)
        root.put("weekStart", weekStart)
        writeSnapshot(context, root)
        appendPending(context, routineId, dateKey, next)
    }

    /** 자정·새 주가 지난 스냅샷이면 오늘 체크·이번 주 기록을 비운다 */
    private fun normalizeToday(today: JSONObject, staleDay: Boolean, staleWeek: Boolean) {
        if (!staleDay && !staleWeek) return
        if (staleDay) today.put("completedToday", 0)
        forEachList(today) { item ->
            if (staleDay) item.put("isCompletedToday", false)
            if (staleWeek) {
                item.put("completedDays", JSONArray(List(7) { false }))
                item.put("completedCount", 0)
                item.put("isGoalReached", false)
            }
        }
    }

    /** 오늘 목록(items·allItems)의 그 루틴 체크와 이번 주 칸을 고친다 */
    private fun patchToday(today: JSONObject, routineId: String, weekday: Int, done: Boolean) {
        forEachList(today) { item ->
            if (item.optString("id") != routineId) return@forEachList
            item.put("isCompletedToday", done)
            // 쉬는 날 흐림은 '안 한 경우'에만 — 했으면 흐리지 않는다
            if (item.has("isRestToday")) item.put("isRestToday", false)
            val days = item.optJSONArray("completedDays") ?: JSONArray(List(7) { false })
            if (weekday < days.length() && days.optBoolean(weekday, false) != done) {
                days.put(weekday, done)
                val count = max(0, item.optInt("completedCount", 0) + if (done) 1 else -1)
                item.put("completedCount", count)
                item.put("isGoalReached", count >= item.optInt("weeklyGoal", 7))
            }
            item.put("completedDays", days)
        }
    }

    /** 달성률 데이터에서 이 루틴의 오늘 완료 여부 (오늘 목록에 없는 루틴을 달성률 위젯에서 누른 경우) */
    private fun currentDoneInStats(
        root: JSONObject,
        routineId: String,
        dateKey: String,
        weekday: Int,
        staleDay: Boolean,
        staleWeek: Boolean,
    ): Boolean? {
        val sources = mutableListOf<JSONObject>()
        root.optJSONObject("stats")?.let { sources.add(it) }
        root.optJSONObject("periods")?.let { periods ->
            val keys = periods.keys()
            while (keys.hasNext()) periods.optJSONObject(keys.next())?.let { sources.add(it) }
        }
        for (stats in sources) {
            val item = findItem(stats, routineId) ?: continue
            item.optJSONArray("monthCells")?.let { cells ->
                for (index in 0 until cells.length()) {
                    val cell = cells.optJSONObject(index) ?: continue
                    if (cell.optString("dateKey") == dateKey) return cell.optBoolean("done", false)
                }
            }
            item.optJSONArray("yearWeeks")?.let { weeks ->
                for (w in 0 until weeks.length()) {
                    val days = weeks.optJSONObject(w)?.optJSONArray("days") ?: continue
                    for (d in 0 until days.length()) {
                        val day = days.optJSONObject(d) ?: continue
                        if (day.optString("dateKey") == dateKey) return day.optBoolean("done", false)
                    }
                }
            }
            item.optJSONArray("completedDays")?.let { days ->
                if (staleDay || staleWeek) return false
                if (weekday < days.length()) return days.optBoolean(weekday, false)
            }
        }
        return null
    }

    /**
     * 달성률(주·월·연)의 오늘 칸 하나를 바로 고친다. 앱을 열면 앱이 다시 계산해 덮어쓴다.
     * 월간·연간은 쉬는 날에 한 경우만 분모에 들어가므로(앱 getPeriodStat) 오늘이 그 루틴의 쉬는 날이면
     * 분모도 함께 하나 늘리거나 줄인다.
     */
    private fun patchStats(
        stats: JSONObject,
        routineId: String,
        dateKey: String,
        weekday: Int,
        done: Boolean,
        staleWeek: Boolean,
    ) {
        val period = stats.optString("period", "week")
        // 지난주 스냅샷의 주간 기록은 손대지 않는다 (앱이 열리면 새 주로 다시 만든다)
        if (period == "week" && staleWeek) return
        var delta = 0
        var denominatorDelta = 0
        var counted = false
        val step = if (done) 1 else -1

        forEachList(stats) { item ->
            if (item.optString("id") != routineId) return@forEachList
            var flipped = false
            when (period) {
                "week" -> {
                    val days = item.optJSONArray("completedDays") ?: JSONArray(List(7) { false })
                    if (weekday < days.length() && days.optBoolean(weekday, false) != done) {
                        days.put(weekday, done)
                        flipped = true
                    }
                    item.put("completedDays", days)
                }
                "month" -> item.optJSONArray("monthCells")?.let { cells ->
                    for (index in 0 until cells.length()) {
                        val cell = cells.optJSONObject(index) ?: continue
                        if (cell.optString("dateKey") != dateKey) continue
                        if (cell.optBoolean("done", false) != done) {
                            cell.put("done", done)
                            flipped = true
                        }
                    }
                }
                else -> item.optJSONArray("yearWeeks")?.let { weeks ->
                    for (w in 0 until weeks.length()) {
                        val days = weeks.optJSONObject(w)?.optJSONArray("days") ?: continue
                        for (d in 0 until days.length()) {
                            val day = days.optJSONObject(d) ?: continue
                            if (day.optString("dateKey") != dateKey) continue
                            if (day.optBoolean("done", false) != done) {
                                day.put("done", done)
                                flipped = true
                            }
                        }
                    }
                }
            }
            if (!flipped) return@forEachList
            val restCounts = period != "week" &&
                WidgetDates.isRest(item.optJSONArray("restDays"), dateKey)
            val count = max(0, item.optInt("count", 0) + step)
            val denominator = max(0, item.optInt("denominator", 0) + if (restCounts) step else 0)
            item.put("count", count)
            item.put("denominator", denominator)
            item.put("ratio", if (denominator > 0) min(1.0, count.toDouble() / denominator) else 0.0)
            item.put("isGoalReached", denominator > 0 && count >= denominator)
            // items 와 allItems 에 같은 루틴이 두 번 있으므로 합계는 한 번만 고친다
            if (!counted) {
                delta = step
                if (restCounts) denominatorDelta = step
                counted = true
            }
        }

        if (delta != 0) {
            val total = max(0, stats.optInt("completedTotal", 0) + delta)
            val denominator = max(0, stats.optInt("denominatorTotal", 0) + denominatorDelta)
            stats.put("completedTotal", total)
            stats.put("denominatorTotal", denominator)
            stats.put("ratio", if (denominator > 0) min(1.0, total.toDouble() / denominator) else 0.0)
        }
    }

    /** payload 의 items·allItems 두 목록의 항목을 모두 돈다 */
    private inline fun forEachList(payload: JSONObject, action: (JSONObject) -> Unit) {
        for (name in arrayOf("items", "allItems")) {
            val list = payload.optJSONArray(name) ?: continue
            for (index in 0 until list.length()) {
                list.optJSONObject(index)?.let(action)
            }
        }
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

    /** `YYYY-MM-DD` 의 요일 (0=일 ~ 6=토, 앱의 restDays 와 같은 값). 못 읽으면 null */
    fun sundayWeekday(key: String): Int? {
        val parts = key.split("-").mapNotNull { it.toIntOrNull() }
        if (parts.size != 3) return null
        val calendar = Calendar.getInstance()
        calendar.clear()
        calendar.set(parts[0], parts[1] - 1, parts[2])
        return calendar.get(Calendar.DAY_OF_WEEK) - 1
    }

    /** 쉬는 요일 목록(0=일 ~ 6=토)에 이 요일이 들어 있는지 */
    fun containsWeekday(restDays: JSONArray?, weekday: Int): Boolean {
        if (restDays == null) return false
        for (index in 0 until restDays.length()) {
            if (restDays.optInt(index, -1) == weekday) return true
        }
        return false
    }

    /** 그날이 쉬는 날인지 */
    fun isRest(restDays: JSONArray?, key: String): Boolean {
        if (restDays == null || restDays.length() == 0) return false
        val weekday = sundayWeekday(key) ?: return false
        return containsWeekday(restDays, weekday)
    }
}
