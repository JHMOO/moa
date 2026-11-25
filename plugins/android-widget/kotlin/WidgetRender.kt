package __WIDGET_PACKAGE__

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import __APP_PACKAGE__.R
import org.json.JSONObject
import kotlin.math.roundToInt

/** 위젯 색·글자 크기 등 한곳에서 관리하는 스타일 값 (앱의 라이트 테마와 같은 톤) */
internal object WidgetStyle {
    val label: Int = Color.parseColor("#111111")
    val secondary: Int = Color.parseColor("#6F6B63")
    val tertiary: Int = Color.parseColor("#8C8880")
    val track: Int = Color.parseColor("#E7E4DE")
    val off: Int = Color.parseColor("#C9C6BF")

    /** 루틴 색 문자열(`#3B82F6`) → 색 값. 깨졌으면 기본 글자색. */
    fun parse(value: String?): Int {
        if (value.isNullOrEmpty()) return label
        return try {
            Color.parseColor(value)
        } catch (error: Exception) {
            label
        }
    }
}

/** 오늘 체크 위젯 한 줄 */
private data class TodayRow(
    val id: String,
    val emoji: String,
    val title: String,
    val color: Int,
    val done: Boolean,
)

/**
 * 위젯 2종의 공통 그리기.
 *
 * 앱이 만들어 둔 스냅샷 JSON(v3)만 읽어 RemoteViews 로 그린다.
 * 위젯 크기(리사이즈)는 AppWidgetManager 의 minWidth/minHeight 로 판단해
 * 표시 개수와 2열 그리드를 정한다.
 */
internal object WidgetRender {

    private const val TODAY_ROW_HEIGHT_DP = 24
    private const val TODAY_HEADER_DP = 30
    private const val TODAY_MAX_ROWS = 8
    private const val TODAY_MAX_ITEMS = 16

    private const val STATS_ROW_HEIGHT_DP = 28
    private const val STATS_HEADER_DP = 50
    private const val STATS_MAX_ROWS = 8

    private const val BAR_CELLS = 10

    private val BAR_CELL_IDS = intArrayOf(
        R.id.rw_stat_bar0,
        R.id.rw_stat_bar1,
        R.id.rw_stat_bar2,
        R.id.rw_stat_bar3,
        R.id.rw_stat_bar4,
        R.id.rw_stat_bar5,
        R.id.rw_stat_bar6,
        R.id.rw_stat_bar7,
        R.id.rw_stat_bar8,
        R.id.rw_stat_bar9,
    )

    // ---------------------------------------------------------------- 갱신 진입점

    fun updateAll(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        for (appWidgetId in manager.getAppWidgetIds(ComponentName(context, TodayWidgetProvider::class.java))) {
            renderTodayWidget(context, manager, appWidgetId)
        }
        for (appWidgetId in manager.getAppWidgetIds(ComponentName(context, StatsWidgetProvider::class.java))) {
            renderStatsWidget(context, manager, appWidgetId)
        }
    }

    fun renderTodayWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        try {
            val views = buildToday(context, manager, appWidgetId)
            manager.updateAppWidget(appWidgetId, views)
        } catch (error: Exception) {
            // 위젯 하나가 깨져도 나머지는 그대로 둔다.
        }
    }

    fun renderStatsWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        try {
            val views = buildStats(context, manager, appWidgetId)
            manager.updateAppWidget(appWidgetId, views)
        } catch (error: Exception) {
            // 위젯 하나가 깨져도 나머지는 그대로 둔다.
        }
    }

    // ---------------------------------------------------------------- ① 오늘 루틴 체크

    private fun buildToday(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_today)
        openAppPendingIntent(context)?.let { views.setOnClickPendingIntent(R.id.rw_today_header, it) }

        val snapshot = WidgetStore.readSnapshot(context)
        val payload = snapshot?.optJSONObject("today")
        if (snapshot == null || payload == null) {
            views.setTextViewText(R.id.rw_today_title, context.getString(R.string.routine_widget_today_title))
            views.setTextViewText(R.id.rw_today_counter, "")
            views.removeAllViews(R.id.rw_today_list)
            views.addView(R.id.rw_today_list, messageView(context, context.getString(R.string.routine_widget_open_app)))
            return views
        }

        val generation = snapshot.optLong("generatedAt", 0L)
        val dateKey = WidgetDates.todayKey()
        val isToday = snapshot.optString("todayKey") == dateKey
        val items = WidgetStore.itemsOf(payload, "allItems")

        val rows = mutableListOf<TodayRow>()
        var plannedDone = 0
        var shownDone = 0
        for (index in 0 until items.length()) {
            val item = items.optJSONObject(index) ?: continue
            val id = item.optString("id")
            if (id.isEmpty()) continue
            val fromSnapshot = isToday && item.optBoolean("isCompletedToday", false)
            if (fromSnapshot) plannedDone += 1
            val done = WidgetStore.overlayDone(context, generation, dateKey, id) ?: fromSnapshot
            if (done) shownDone += 1
            rows.add(
                TodayRow(
                    id = id,
                    emoji = item.optString("emoji"),
                    title = item.optString("title"),
                    color = WidgetStyle.parse(item.optString("color")),
                    done = done,
                ),
            )
        }

        val total = maxOf(payload.optInt("totalCount", rows.size), rows.size)
        val doneCount = payload.optInt("completedToday", plannedDone) + (shownDone - plannedDone)

        views.setTextViewText(
            R.id.rw_today_title,
            payload.optString("title", context.getString(R.string.routine_widget_today_title)),
        )
        views.setTextViewText(R.id.rw_today_counter, "$doneCount/$total")

        val (capacity, twoColumns) = todayCapacity(manager, appWidgetId)
        val visible = rows.take(capacity)

        views.removeAllViews(R.id.rw_today_list)
        if (visible.isEmpty()) {
            views.addView(
                R.id.rw_today_list,
                messageView(context, context.getString(R.string.routine_widget_no_routines)),
            )
            return views
        }

        if (twoColumns) {
            for (pair in visible.chunked(2)) {
                views.addView(R.id.rw_today_list, pairView(context, appWidgetId, dateKey, pair))
            }
        } else {
            for (row in visible) {
                views.addView(R.id.rw_today_list, singleView(context, appWidgetId, dateKey, row))
            }
        }

        val hidden = total - visible.size
        if (hidden > 0) {
            views.addView(
                R.id.rw_today_list,
                messageView(context, context.getString(R.string.routine_widget_more, hidden)),
            )
        }
        return views
    }

    private fun singleView(
        context: Context,
        appWidgetId: Int,
        dateKey: String,
        row: TodayRow,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_item)
        bindCell(views, R.id.rw_item_emoji, R.id.rw_item_title, R.id.rw_item_check, row)
        views.setOnClickPendingIntent(
            R.id.rw_item_root,
            togglePendingIntent(context, appWidgetId, row.id, dateKey),
        )
        return views
    }

    private fun pairView(
        context: Context,
        appWidgetId: Int,
        dateKey: String,
        pair: List<TodayRow>,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_item_pair)

        val left = pair[0]
        bindCell(views, R.id.rw_pair_left_emoji, R.id.rw_pair_left_title, R.id.rw_pair_left_check, left)
        views.setOnClickPendingIntent(
            R.id.rw_pair_left,
            togglePendingIntent(context, appWidgetId, left.id, dateKey),
        )

        if (pair.size > 1) {
            val right = pair[1]
            bindCell(views, R.id.rw_pair_right_emoji, R.id.rw_pair_right_title, R.id.rw_pair_right_check, right)
            views.setOnClickPendingIntent(
                R.id.rw_pair_right,
                togglePendingIntent(context, appWidgetId, right.id, dateKey),
            )
            views.setViewVisibility(R.id.rw_pair_right, View.VISIBLE)
        } else {
            views.setViewVisibility(R.id.rw_pair_right, View.INVISIBLE)
        }
        return views
    }

    private fun bindCell(
        views: RemoteViews,
        emojiId: Int,
        titleId: Int,
        checkId: Int,
        row: TodayRow,
    ) {
        views.setTextViewText(emojiId, row.emoji)
        views.setTextViewText(titleId, row.title)
        views.setTextColor(titleId, if (row.done) WidgetStyle.tertiary else WidgetStyle.label)
        views.setTextViewText(checkId, if (row.done) "✓" else "○")
        views.setTextColor(checkId, if (row.done) row.color else WidgetStyle.off)
    }

    // ---------------------------------------------------------------- ② 달성률

    private fun buildStats(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_stats)
        openAppPendingIntent(context)?.let { views.setOnClickPendingIntent(R.id.rw_stats_header, it) }

        val snapshot = WidgetStore.readSnapshot(context)
        val payload = snapshot?.optJSONObject("stats")
        if (snapshot == null || payload == null) {
            views.setTextViewText(R.id.rw_stats_title, context.getString(R.string.routine_widget_stats_title))
            views.setTextViewText(R.id.rw_stats_percent, "")
            views.setTextViewText(R.id.rw_stats_range, context.getString(R.string.routine_widget_open_app))
            views.setTextViewText(R.id.rw_stats_total, "")
            views.setViewVisibility(R.id.rw_stats_progress, View.GONE)
            views.removeAllViews(R.id.rw_stats_list)
            return views
        }

        val unit = payload.optString("unit", "회")
        val ratio = payload.optDouble("ratio", 0.0).coerceIn(0.0, 1.0)
        val completed = payload.optInt("completedTotal", 0)
        val denominator = payload.optInt("denominatorTotal", 0)

        views.setTextViewText(
            R.id.rw_stats_title,
            payload.optString("title", context.getString(R.string.routine_widget_stats_title)),
        )
        views.setTextViewText(R.id.rw_stats_percent, "${(ratio * 100).roundToInt()}%")
        views.setTextViewText(R.id.rw_stats_range, payload.optString("rangeLabel"))
        views.setTextViewText(R.id.rw_stats_total, "$completed/$denominator$unit")
        views.setViewVisibility(R.id.rw_stats_progress, View.VISIBLE)
        views.setProgressBar(
            R.id.rw_stats_progress,
            if (denominator > 0) denominator else 1,
            completed.coerceAtMost(denominator.coerceAtLeast(1)),
            false,
        )

        val rows = WidgetStore.itemsOf(payload, "allItems")
        val rowBudget = statsRowBudget(manager, appWidgetId)

        views.removeAllViews(R.id.rw_stats_list)
        if (rows.length() == 0) {
            views.addView(
                R.id.rw_stats_list,
                messageView(context, context.getString(R.string.routine_widget_no_routines)),
            )
            return views
        }

        var drawn = 0
        for (index in 0 until rows.length()) {
            if (drawn >= rowBudget) break
            val item = rows.optJSONObject(index) ?: continue
            views.addView(R.id.rw_stats_list, statRowView(context, item, unit))
            drawn += 1
        }

        val hidden = maxOf(payload.optInt("capacity", rows.length()), rows.length()) - drawn
        if (hidden > 0) {
            views.addView(
                R.id.rw_stats_list,
                messageView(context, context.getString(R.string.routine_widget_more, hidden)),
            )
        }
        return views
    }

    private fun statRowView(context: Context, item: JSONObject, unit: String): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_stat_row)
        val color = WidgetStyle.parse(item.optString("color"))

        views.setTextViewText(R.id.rw_stat_emoji, item.optString("emoji"))
        views.setTextViewText(R.id.rw_stat_title, item.optString("title"))
        views.setTextColor(R.id.rw_stat_title, color)
        views.setTextViewText(
            R.id.rw_stat_value,
            "${item.optInt("count", 0)}/${item.optInt("denominator", 0)}$unit",
        )

        val ratio = item.optDouble("ratio", 0.0).coerceIn(0.0, 1.0)
        val filled = (ratio * BAR_CELLS).roundToInt().coerceIn(0, BAR_CELLS)
        for (index in BAR_CELL_IDS.indices) {
            val cellColor = if (index < filled) color else WidgetStyle.track
            views.setInt(BAR_CELL_IDS[index], "setBackgroundColor", cellColor)
        }
        return views
    }

    // ---------------------------------------------------------------- 공통

    private fun todayCapacity(manager: AppWidgetManager, appWidgetId: Int): Pair<Int, Boolean> {
        val options = manager.getAppWidgetOptions(appWidgetId)
        val minWidth = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 180)
        val minHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 160)

        val twoColumns = minWidth >= 230 && minHeight >= 200
        val rowBudget = ((minHeight - TODAY_HEADER_DP) / TODAY_ROW_HEIGHT_DP)
            .coerceIn(1, TODAY_MAX_ROWS)
        val capacity = if (twoColumns) {
            (rowBudget * 2).coerceAtMost(TODAY_MAX_ITEMS)
        } else {
            rowBudget
        }
        return Pair(capacity, twoColumns)
    }

    private fun statsRowBudget(manager: AppWidgetManager, appWidgetId: Int): Int {
        val options = manager.getAppWidgetOptions(appWidgetId)
        val minHeight = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 160)
        return ((minHeight - STATS_HEADER_DP) / STATS_ROW_HEIGHT_DP).coerceIn(1, STATS_MAX_ROWS)
    }

    private fun messageView(context: Context, message: String): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_message)
        views.setTextViewText(R.id.rw_message, message)
        return views
    }

    private fun openAppPendingIntent(context: Context): PendingIntent? {
        val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    private fun togglePendingIntent(
        context: Context,
        appWidgetId: Int,
        routineId: String,
        dateKey: String,
    ): PendingIntent {
        val intent = Intent(context, TodayWidgetProvider::class.java).apply {
            action = TodayWidgetProvider.ACTION_TOGGLE
            // 루틴마다 다른 PendingIntent 가 되도록 data 를 붙인다.
            data = Uri.parse(
                "dailyroutine://widget/today/$appWidgetId/${Uri.encode(routineId)}/$dateKey",
            )
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            putExtra(TodayWidgetProvider.EXTRA_ROUTINE_ID, routineId)
        }
        return PendingIntent.getBroadcast(
            context,
            appWidgetId * 197 + routineId.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
