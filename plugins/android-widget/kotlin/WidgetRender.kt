package __WIDGET_PACKAGE__

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Parcelable
import android.text.SpannableString
import android.text.Spanned
import android.text.TextPaint
import android.text.TextUtils
import android.text.style.StrikethroughSpan
import android.util.Log
import android.util.Size
import android.util.SizeF
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt
import __APP_PACKAGE__.R

/** 루틴 색 문자열(`#3B82F6`) → 색 값. 깨졌으면 대체 색. */
internal object WidgetStyle {
    fun parse(value: String?, fallback: Int): Int {
        if (value.isNullOrEmpty()) return fallback
        return try {
            Color.parseColor(value)
        } catch (error: Exception) {
            fallback
        }
    }

    fun parseOrNull(value: String?): Int? {
        if (value.isNullOrEmpty()) return null
        return try {
            Color.parseColor(value)
        } catch (error: Exception) {
            null
        }
    }
}

/**
 * 위젯 팔레트 — 앱의 테마(라이트·다크)와 포인트 색을 그대로 따른다.
 *
 * 앱은 스냅샷에 `theme`('light'|'dark')·`accentColor`(`#RRGGBB`)를 실어 보낸다.
 * 값이 없으면(예전 스냅샷) 앱의 라이트 기본 팔레트를 쓴다.
 */
internal class WidgetPalette private constructor(val isDark: Boolean, accent: Int?) {
    // 다크 위젯도 앱과 같은 짙은 그레이 — 순수 블랙은 홈 화면 배경과 붙어 버려 카드 경계가 사라졌다.
    val label: Int = if (isDark) 0xFFF2F4F8.toInt() else 0xFF111111.toInt()
    val secondary: Int = if (isDark) 0xFFA6AAB3.toInt() else 0xFF7A756C.toInt()
    val tertiary: Int = if (isDark) 0xFF858A94.toInt() else 0xFFACA69C.toInt()
    val track: Int = if (isDark) 0xFF2C2E33.toInt() else 0xFFEFECE6.toInt()
    val hairline: Int = if (isDark) 0xFF43474F.toInt() else 0xFFD8D2C7.toInt()
    val widget: Int = if (isDark) 0xFF1F2126.toInt() else 0xFFFFFFFF.toInt()
    val widgetBorder: Int = if (isDark) 0xFF3A3D44.toInt() else 0xFFE9E5DD.toInt()
    /** 앱 포인트 색 — 진행 막대·오늘 표시에 쓴다 */
    val tint: Int = accent ?: label

    companion object {
        fun of(snapshot: JSONObject?): WidgetPalette {
            if (snapshot == null) return WidgetPalette(false, null)
            val dark = snapshot.optString("theme", "light") == "dark"
            return WidgetPalette(dark, WidgetStyle.parseOrNull(snapshot.optString("accentColor")))
        }

        /**
         * 앱 테마가 '시스템'이면 기기 다크 모드를 직접 따른다.
         *  · 안드로이드 12+ : 낮/밤 두 벌을 함께 넘겨 **런처가 테마 전환 즉시** 바꿔 그린다
         *    (예전에는 앱이 정한 색 한 벌만 넘겨서 앱을 한 번 열어야 위젯이 바뀌었다).
         *  · 그 아래 : 위젯을 그리는 시점의 기기 테마로 그린다.
         * 라이트/다크를 직접 고른 경우는 그 한 벌만 쓴다.
         */
        fun themed(context: Context, snapshot: JSONObject?): ThemedPalette {
            if (snapshot == null || snapshot.optString("themeMode", "") != "system") {
                val fixed = of(snapshot)
                return ThemedPalette(fixed, null, fixed)
            }
            val accent = WidgetStyle.parseOrNull(snapshot.optString("accentColor"))
            val day = WidgetPalette(false, WidgetStyle.parseOrNull(snapshot.optString("accentLight")) ?: accent)
            val night = WidgetPalette(true, WidgetStyle.parseOrNull(snapshot.optString("accentDark")) ?: accent)
            val nightMode = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
            val current = if (nightMode == Configuration.UI_MODE_NIGHT_YES) night else day
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                ThemedPalette(day, night, current)
            } else {
                ThemedPalette(current, null, current)
            }
        }
    }
}

/** 낮/밤 팔레트 — night 가 있으면 (안드로이드 12+) 런처가 기기 테마에 맞춰 고른다. */
internal class ThemedPalette(val day: WidgetPalette, val night: WidgetPalette?, val current: WidgetPalette) {
    val dual: Boolean get() = night != null
}

/** 위젯 한 칸의 실제 크기 (런처가 알려 준 dp + 기기 밀도) */
private data class WidgetBox(val widthDp: Float, val heightDp: Float, val density: Float) {
    val widthPx: Int get() = max(1, (widthDp * density).roundToInt())
    val heightPx: Int get() = max(1, (heightDp * density).roundToInt())
}

/**
 * 앱 미리보기(WidgetPreview.tsx)와 **같은 비율**로 위젯 크기에 맞춰 늘었다 줄었다 하는 치수.
 *
 * 미리보기의 '대' 카드 폭(360pt)을 기준으로 보고, 실제 위젯 폭의 비율만큼
 * 여백·글자·체크·막대를 함께 키운다. 다만 1.25배를 넘기지 않는다 —
 * 런처가 폭을 실제보다 크게 알려 줘도 글자가 갑자기 거대해지지 않게.
 */
private class Metrics(
    val box: WidgetBox,
    val palette: WidgetPalette,
    /** 낮/밤 두 벌로 그릴 때의 팔레트 (없으면 palette 한 벌) */
    val themed: ThemedPalette = ThemedPalette(palette, null, palette),
) {
    val scale: Float = (box.widthDp / REFERENCE_WIDTH_DP).coerceIn(0.72f, 1.25f)
    val density: Float = box.density

    /** 미리보기 pt → 위젯 px (글자 크기는 위젯 폭에 비례해 함께 커진다) */
    fun px(pt: Float): Float = pt * scale * density
    fun pxInt(pt: Float): Int = max(1, px(pt).roundToInt())

    /** dp → px — 레이아웃 XML 의 고정 크기(줄 높이)와 정확히 같은 값 */
    fun dp(value: Float): Int = max(1, (value * density).roundToInt())

    val padding: Int = pxInt(13f)
    val gap: Int = pxInt(7f)
    val radius: Float = px(24f)
    val title: Float = px(15f)
    val subtitle: Float = px(10f)
    val badge: Float = px(11.5f)
    val badgePadH: Int = pxInt(8f)
    val badgePadV: Int = pxInt(2f)
    val rowTitle: Float = px(13f)
    val emoji: Float = px(15f)
    val emojiBox: Int = pxInt(26f)
    val check: Int = pxInt(18f)
    val percent: Float = px(26f)
    val count: Float = px(11f)
    val barHeight: Int = pxInt(4.5f)
    val rowGap: Int = pxInt(5f)
    val columnGap: Int = pxInt(8f)
    val titleColumn: Int = pxInt(88f)
    val rowHeight: Int = pxInt(33f)

    // ---- ① 오늘 체크 위젯 전용 (컴팩트한 고정 줄)

    /** 줄 하나의 높이 — routine_widget_item.xml 의 28dp 와 같은 값 */
    val todayRowHeight: Int = dp(TODAY_ROW_HEIGHT_DP)
    /** 줄 하나의 최소 높이 — 18개(2열 9줄)를 넣으려면 줄을 이만큼까지 줄인다 */
    val todayMinRowHeight: Int = dp(TODAY_MIN_ROW_HEIGHT_DP)
    /** 제목 + 날짜 두 줄짜리 헤더 높이 추정 */
    val todayHeaderHeight: Int = dp(30f)
    /** 달성률 위젯과 같은 상하좌우 여백 (padding 과 같은 값) */
    val todayPadding: Int = pxInt(13f)
    val todayGap: Int = dp(4f)
    val todayTitle: Float = px(13f)
    val todaySubtitle: Float = px(8.5f)
    val todayBadge: Float = px(9.5f)
    val todayRowTitle: Float = px(12.5f)
    val todayEmoji: Float = px(13f)
    val todayEmojiBox: Int = dp(18f)
    val todayCheck: Int = dp(16f)

    /** 제목 + 날짜 두 줄 (헤더) 높이 추정 — 달성률 위젯 */
    val headerHeight: Int = pxInt(36f)

    companion object {
        /** 앱 미리보기의 '대' 카드 폭 (pt) */
        const val REFERENCE_WIDTH_DP = 360f
        /** 오늘 체크 위젯 한 줄의 고정 높이 (dp) — XML 의 layout_height 와 같아야 한다 */
        const val TODAY_ROW_HEIGHT_DP = 28f
        /** 오늘 체크 위젯 한 줄의 최소 높이 (dp) — 18개를 넣을 때만 줄인다 */
        const val TODAY_MIN_ROW_HEIGHT_DP = 23f
    }
}

/**
 * 달성률 위젯에서 루틴 칸이 그려진 자리 — Bitmap 위에 겹칠 투명 탭 칸을 같은 자리에 놓기 위해.
 * 위치는 Bitmap 크기에 대한 비율(0~1)이라 Bitmap 을 줄여 그려도 그대로 맞는다.
 */
private data class StatsHitLayout(
    /** 화면에 그려진 루틴 id (그린 순서) */
    val ids: List<String>,
    val columns: Int,
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
)

/** 오늘 체크 위젯 한 줄 */
private data class TodayRow(
    val id: String,
    val emoji: String,
    val title: String,
    val color: Int,
    val done: Boolean,
    /** 오늘이 쉬는 날이고 아직 안 했는지 — 흐리게 그린다 (iOS 위젯과 같은 규칙) */
    val resting: Boolean = false,
)

/**
 * 위젯 2종의 공통 그리기.
 *
 * 앱이 만들어 둔 스냅샷 JSON(v3)만 읽어 RemoteViews 로 그린다.
 *
 * ★ 안드로이드 위젯은 홈 화면에서 **사용자가 마음대로 늘리고 줄일 수 있다**.
 *   그래서 표시 개수를 고정 상수로 자르지 않고, 매번 실제 위젯 크기를 읽어
 *     · 폭 → 열 수 (1열 / 2열)
 *     · 높이 → 들어가는 줄 수 (헤더·여백을 뺀 가용 높이 ÷ 줄 높이)
 *     · 폭 → 글자·여백 비율 (미리보기와 같은 비례)
 *   를 다시 계산한다. 달성률 위젯의 주간 점·월간 달력·연간 잔디는
 *   계산한 칸 크기(px)에 딱 맞는 Bitmap 을 Canvas 로 그려 넣어
 *   앱 미리보기와 같은 모양으로 여백 없이 채운다.
 */
internal object WidgetRender {

    private const val TWO_COLUMN_MIN_WIDTH_DP = 240f
    /** 이 폭을 넘으면 월간 달성률을 3열로 그린다 (3열 × 6줄 = 18개) */
    private const val THREE_COLUMN_MIN_WIDTH_DP = 290f
    private const val FALLBACK_WIDTH_DP = 320f
    private const val FALLBACK_HEIGHT_DP = 260f
    private const val MIN_WIDTH_DP = 60f
    private const val MAX_WIDTH_DP = 1600f
    private const val MIN_HEIGHT_DP = 50f
    private const val MAX_HEIGHT_DP = 2400f
    /** 위젯 상자의 가로:세로 허용 범위 — 이보다 벌어지면 비율을 보정한다 (최대 3.2:1) */
    private const val MAX_ASPECT = 3.2f

    /** 월간 미니 표시의 열·줄 — 1~31일을 작은 정사각형 두 줄로 접는다 (앱 미리보기와 같은 값) */
    private const val MONTH_COLUMNS = 16
    private const val MONTH_ROWS = 2

    /** 오늘 체크 위젯의 한 화면 상한 — 2열 × 9줄 = 18개 (앱 미리보기의 대형과 같다) */
    private const val TODAY_MAX_ITEMS = 18
    /** 월간 달성률의 한 화면 줄 수 — 가로 3 × 세로 6 = 18개 */
    private const val MONTH_MAX_ROWS = 6

    /**
     * 통째로 그리는 달성률 위젯 Bitmap 의 상한.
     *
     * Bitmap 은 RemoteViews 와 함께 Binder 로 런처에 넘어간다(프로세스당 1MB 트랜잭션 한도,
     * 런처 메모리 한도). 그래서 밀도 2.0배 · 긴 변 1000px · 전체 40만 픽셀
     * (ARGB_8888 기준 약 1.6MB)을 넘지 않게 줄여서 그린다. 상한에 걸리면 가로·세로를
     * 같은 비율로 줄이므로 ImageView(fitXY)가 다시 늘려도 비례는 그대로다.
     */
    /**
     * 기본은 기기 밀도 그대로 그린다 (예전 2.0x · 40만 px 상한 때문에 2.6~3x 화면에서
     * Bitmap 이 늘어나 오늘 위젯보다 흐릿하고 글자가 두꺼워 보였다).
     * 런처가 큰 Bitmap 을 거부하면 renderStatsWidget 이 LITE 상한으로 한 번 더 그린다.
     */
    private const val MAX_BITMAP_PIXELS = 2_400_000.0
    private const val MAX_BITMAP_SIDE_PX = 2200f
    private const val MAX_BITMAP_DENSITY = 4.0f
    private const val LITE_BITMAP_PIXELS = 400_000.0
    private const val DUAL_BITMAP_PIXELS = 1_300_000.0
    private const val LITE_BITMAP_SIDE_PX = 1000f
    private const val LITE_BITMAP_DENSITY = 2.0f

    private const val TAG = "RoutineWidget"

    /** 쉬는 날(안 함) 루틴의 불투명도 — iOS 위젯의 opacity 0.45 와 같은 값 */
    private const val RESTING_ALPHA = 115

    private fun withAlpha(color: Int, alpha: Int): Int =
        (color and 0x00FFFFFF) or (alpha.coerceIn(0, 255) shl 24)

    // ---------------------------------------------------------------- 갱신 진입점

    /** 오늘 위젯만 다시 그린다 (오늘 위젯 탭처럼 달성률 화면이 안 바뀐 갱신용) */
    fun updateToday(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        for (appWidgetId in manager.getAppWidgetIds(ComponentName(context, TodayWidgetProvider::class.java))) {
            renderTodayWidget(context, manager, appWidgetId)
        }
        scheduleMidnight(context)
    }

    /** 달성률 위젯만 다시 그린다 (전체 캔버스 Bitmap 이라 탭마다 그리면 비싸다) */
    fun updateStats(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        for (appWidgetId in manager.getAppWidgetIds(ComponentName(context, StatsWidgetProvider::class.java))) {
            renderStatsWidget(context, manager, appWidgetId)
        }
    }

    fun updateAll(context: Context) {
        updateToday(context)
        updateStats(context)
    }

    /**
     * 다음 자정 직후(00:00:05 ~ 00:10)에 위젯을 다시 그리도록 알람을 건다.
     * Android 8+ 는 DATE_CHANGED 를 매니페스트 리시버에 보내 주지 않아서,
     * 이게 없으면 30분 주기 갱신이 올 때까지 어제 화면이 남는다.
     * 정확한 알람이 아니라 창(window) 알람이라 별도 권한이 필요 없다.
     */
    private fun scheduleMidnight(context: Context) {
        try {
            val next = java.util.Calendar.getInstance().apply {
                add(java.util.Calendar.DAY_OF_YEAR, 1)
                set(java.util.Calendar.HOUR_OF_DAY, 0)
                set(java.util.Calendar.MINUTE, 0)
                set(java.util.Calendar.SECOND, 5)
                set(java.util.Calendar.MILLISECOND, 0)
            }
            val intent = Intent(context, TodayWidgetProvider::class.java)
                .setAction(TodayWidgetProvider.ACTION_MIDNIGHT)
            val pending = PendingIntent.getBroadcast(
                context,
                9001,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            alarms.setWindow(AlarmManager.RTC, next.timeInMillis, 10 * 60_000L, pending)
        } catch (error: Throwable) {
            Log.w(TAG, "자정 갱신 알람을 걸지 못했습니다", error)
        }
    }

    /**
     * 오늘 체크 위젯 하나를 다시 그린다.
     *
     * ★ 예전에는 `catch (error: Exception)` 으로 조용히 넘겨서, 그리는 도중 예외가 나면
     *   `updateAppWidget` 이 아예 불리지 않고 위젯이 **초기 레이아웃(제목만 있는 흰 카드)**
     *   그대로 남았다. 지금은 어떤 예외(Throwable)가 나도 카드 + 안내 문구로 폴백해
     *   '빈 화면'이 남지 않게 한다.
     */
    fun renderTodayWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        val views = try {
            buildToday(context, manager, appWidgetId)
        } catch (error: Throwable) {
            // 조용한 실패는 원인을 숨긴다 — 다음에 같은 일이 생기면 logcat 에서 볼 수 있게 남긴다.
            Log.w(TAG, "오늘 체크 위젯을 그리지 못해 폴백 화면으로 갱신합니다", error)
            try {
                todayFallback(context)
            } catch (fallbackError: Throwable) {
                RemoteViews(context.packageName, R.layout.routine_widget_today)
            }
        }
        try {
            manager.updateAppWidget(appWidgetId, views)
        } catch (error: Throwable) {
            // 런처가 갱신을 받지 못해도(예: 너무 큰 Bitmap) 앱 동작에는 영향이 없다.
            Log.w(TAG, "오늘 체크 위젯 갱신을 런처가 받지 못했습니다", error)
        }
    }

    /**
     * 달성률 위젯 하나를 다시 그린다.
     *
     * Bitmap·Binder 한도로 갱신이 거부되면(Binder 트랜잭션 초과 등) 카드 + 안내 문구만
     * 담은 가벼운 화면으로 한 번 더 시도해, 투명 화면 대신 항상 카드가 보이게 한다.
     */
    fun renderStatsWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
        val views = try {
            buildStats(context, manager, appWidgetId)
        } catch (error: Throwable) {
            Log.w(TAG, "달성률 위젯을 그리지 못해 폴백 화면으로 갱신합니다", error)
            try {
                statsFallback(context, WidgetPalette.of(readSnapshotQuietly(context)))
            } catch (fallbackError: Throwable) {
                RemoteViews(context.packageName, R.layout.routine_widget_stats)
            }
        }
        try {
            manager.updateAppWidget(appWidgetId, views)
        } catch (error: Throwable) {
            Log.w(TAG, "달성률 위젯 갱신을 런처가 받지 못했습니다 — 작은 Bitmap 으로 다시 시도합니다", error)
            try {
                manager.updateAppWidget(appWidgetId, buildStats(context, manager, appWidgetId, lite = true))
                return
            } catch (liteError: Throwable) {
                Log.w(TAG, "작은 Bitmap 도 거부되어 폴백 화면으로 갱신합니다", liteError)
            }
            try {
                manager.updateAppWidget(
                    appWidgetId,
                    statsFallback(context, WidgetPalette.of(readSnapshotQuietly(context))),
                )
            } catch (fallbackError: Throwable) {
                // 위젯 하나가 갱신되지 않아도 나머지 위젯과 앱은 그대로 동작한다.
            }
        }
    }

    private fun readSnapshotQuietly(context: Context): JSONObject? = try {
        WidgetStore.readSnapshot(context)
    } catch (error: Throwable) {
        null
    }

    /** 어떤 이유로 그리지 못해도 '흰 카드 + 안내 문구'는 남기는 최소 화면 */
    private fun todayFallback(context: Context): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_today)
        views.setInt(R.id.rw_today_root, "setBackgroundResource", R.drawable.routine_widget_bg)
        views.setTextViewText(R.id.rw_today_title, context.getString(R.string.routine_widget_today_title))
        views.setTextViewText(R.id.rw_today_date, "")
        views.setViewVisibility(R.id.rw_today_counter, View.GONE)
        views.setViewVisibility(R.id.rw_today_footer, View.GONE)
        views.removeAllViews(R.id.rw_today_list)
        val message = RemoteViews(context.packageName, R.layout.routine_widget_message)
        message.setTextViewText(R.id.rw_message, context.getString(R.string.routine_widget_error))
        message.setTextColor(R.id.rw_message, WidgetPalette.of(null).secondary)
        views.addView(R.id.rw_today_list, message)
        return views
    }

    /** 어떤 이유로 그리지 못해도 투명 화면 대신 '카드 + 안내 문구'를 보여 주는 화면 */
    private fun statsFallback(context: Context, palette: WidgetPalette): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_stats)
        views.setInt(
            R.id.rw_stats_root,
            "setBackgroundResource",
            if (palette.isDark) R.drawable.routine_widget_bg_dark else R.drawable.routine_widget_bg,
        )
        views.setViewVisibility(R.id.rw_stats_image, View.GONE)
        views.setViewVisibility(R.id.rw_stats_text, View.VISIBLE)
        views.setTextViewText(R.id.rw_stats_text, context.getString(R.string.routine_widget_error))
        views.setTextColor(R.id.rw_stats_text, palette.secondary)
        return views
    }

    // ---------------------------------------------------------------- ① 오늘 루틴 체크

    private fun buildToday(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_today)
        val snapshot = WidgetStore.readSnapshot(context)
        val payload = snapshot?.optJSONObject("today")
        val themed = WidgetPalette.themed(context, snapshot)
        val palette = themed.current
        val box = resolveBox(context, manager, appWidgetId)
        val metrics = Metrics(box, palette, themed)
        val dateKey = WidgetDates.todayKey()

        themedBackground(
            views,
            R.id.rw_today_root,
            themed,
            R.drawable.routine_widget_bg_light,
            R.drawable.routine_widget_bg_dark,
            R.drawable.routine_widget_bg,
        )
        views.setViewPadding(
            R.id.rw_today_root,
            metrics.todayPadding,
            metrics.todayPadding,
            metrics.todayPadding,
            metrics.todayPadding,
        )
        views.setViewPadding(R.id.rw_today_header, 0, 0, 0, metrics.todayGap)

        views.setTextViewTextSize(R.id.rw_today_title, TypedValue.COMPLEX_UNIT_PX, metrics.todayTitle)
        themedTextColor(views, R.id.rw_today_title, themed) { it.label }
        views.setTextViewTextSize(R.id.rw_today_date, TypedValue.COMPLEX_UNIT_PX, metrics.todaySubtitle)
        themedTextColor(views, R.id.rw_today_date, themed) { it.secondary }
        views.setTextViewText(R.id.rw_today_date, WidgetDates.koreanDateLabel())

        views.setViewVisibility(R.id.rw_today_counter, View.VISIBLE)
        views.setTextViewTextSize(R.id.rw_today_counter, TypedValue.COMPLEX_UNIT_PX, metrics.todayBadge)
        themedTextColor(views, R.id.rw_today_counter, themed) { it.label }
        themedBackground(
            views,
            R.id.rw_today_counter,
            themed,
            R.drawable.routine_widget_badge_light,
            R.drawable.routine_widget_badge_dark,
            R.drawable.routine_widget_badge,
        )
        views.setViewPadding(
            R.id.rw_today_counter,
            metrics.badgePadH,
            metrics.badgePadV,
            metrics.badgePadH,
            metrics.badgePadV,
        )

        views.removeAllViews(R.id.rw_today_list)
        views.setViewVisibility(R.id.rw_today_footer, View.GONE)

        if (snapshot == null || payload == null) {
            views.setViewVisibility(R.id.rw_today_counter, View.GONE)
            views.addView(
                R.id.rw_today_list,
                messageView(context, context.getString(R.string.routine_widget_open_app), palette, metrics),
            )
            return views
        }

        val isToday = snapshot.optString("todayKey") == dateKey
        // 쉬는 요일 판단은 스냅샷 날짜가 아니라 그리는 날의 요일로 한다 (자정이 지나 앱을 열기 전에도 맞게)
        val todayWeekday = (WidgetDates.weekdayIndex() + 1) % 7
        val items = WidgetStore.itemsOf(payload, "allItems")
        val showCompleted = snapshot.optJSONObject("config")?.optBoolean("showCompleted", true) ?: true

        val rows = mutableListOf<TodayRow>()
        var shownDone = 0
        var restingCount = 0
        var listedCount = 0
        for (index in 0 until items.length()) {
            val item = items.optJSONObject(index) ?: continue
            val id = item.optString("id")
            if (id.isEmpty()) continue
            listedCount += 1
            // 위젯에서 누른 체크는 WidgetStore.toggle 이 스냅샷에 바로 고쳐 써 둔다
            val done = isToday && item.optBoolean("isCompletedToday", false)
            if (done) shownDone += 1
            val resting = !done && WidgetDates.containsWeekday(item.optJSONArray("restDays"), todayWeekday)
            if (resting) restingCount += 1
            // '완료 숨기기' — 앱에서 이미 완료한 오늘 루틴만 뺀다 (위젯에서 방금 누른 건 체크된 채로 보인다)
            if (!showCompleted && done && !WidgetStore.isWidgetToggled(snapshot, id)) continue
            rows.add(
                TodayRow(
                    id = id,
                    emoji = item.optString("emoji"),
                    title = item.optString("title"),
                    color = WidgetStyle.parse(item.optString("color"), palette.label),
                    done = done,
                    resting = resting,
                ),
            )
        }

        val total = max(payload.optInt("totalCount", listedCount), listedCount)
        // 스냅샷이 어제 것이면 어제 완료 수를 더하지 않는다 (자정 직후 '5/8' 인데 칸은 모두 빈 문제)
        val doneCount = if (isToday) payload.optInt("completedToday", shownDone) else shownDone
        // 쉬는 날인데 안 한 루틴은 오늘 진행률의 분모에서 뺀다 (앱 루틴 화면·iOS 위젯과 같은 규칙)
        val progressTotal = max(doneCount, total - restingCount)

        views.setTextViewText(
            R.id.rw_today_title,
            payload.optString("title", context.getString(R.string.routine_widget_today_title)),
        )
        views.setTextViewText(R.id.rw_today_counter, "$doneCount/$progressTotal")

        if (rows.isEmpty()) {
            views.addView(
                R.id.rw_today_list,
                messageView(context, context.getString(R.string.routine_widget_no_routines), palette, metrics),
            )
            return views
        }

        // 폭 → 열 수, 높이 → 줄 수. 둘 다 실제 위젯 크기에서 매번 새로 계산한다.
        // 18개(2열 9줄)까지 보이도록, 마지막 한 줄이 모자라면 줄 높이를 조금 줄여 채운다.
        val columns = if (box.widthDp >= TWO_COLUMN_MIN_WIDTH_DP) 2 else 1
        val layout = planToday(metrics, box, columns, rows.size)
        val visible = rows.take(layout.capacity)
        // 완료를 숨기면 total(전체 루틴 수)과 그릴 줄 수가 다르다 — 실제로 못 그린 줄만 센다
        val orderedCount = WidgetStore.itemsOf(payload, "items").length() + payload.optInt("hiddenCount", 0)
        val hidden = max(0, max(if (isToday) orderedCount else 0, rows.size) - visible.size)

        if (columns == 2) {
            for (pair in visible.chunked(2)) {
                views.addView(
                    R.id.rw_today_list,
                    pairView(context, appWidgetId, dateKey, pair, metrics, layout),
                )
            }
        } else {
            for (row in visible) {
                views.addView(
                    R.id.rw_today_list,
                    singleView(context, appWidgetId, dateKey, row, metrics, layout),
                )
            }
        }

        if (hidden > 0) {
            views.setTextViewText(
                R.id.rw_today_footer,
                context.getString(R.string.routine_widget_more, hidden),
            )
            themedTextColor(views, R.id.rw_today_footer, themed) { it.secondary }
            views.setTextViewTextSize(
                R.id.rw_today_footer,
                TypedValue.COMPLEX_UNIT_PX,
                metrics.todaySubtitle,
            )
            views.setViewVisibility(R.id.rw_today_footer, View.VISIBLE)
        }
        return views
    }

    /**
     * 오늘 체크 위젯의 줄 배치 — 열 수·표시 개수·줄 높이.
     *
     * 홈 화면 위젯은 사용자가 마음대로 늘리고 줄이므로, 실제 높이에서 헤더·여백·
     * (`+N개 더 있어요` 자리)를 뺀 가용 높이로 줄 수를 다시 계산한다.
     * 28dp 줄로 18개(2열 9줄)가 안 들어오면 줄을 최소 23dp 까지 줄여 18개를 채우고,
     * 그보다 큰 위젯은 들어가는 만큼 더 보여 준다 (Pixel 10 Pro XL 에서 18개가 다 보이게).
     */
    private data class TodayLayout(
        /** 한 화면에 보이는 루틴 수 */
        val capacity: Int,
        /** 한 줄의 높이 (px) */
        val rowHeightPx: Int,
        /** 한 줄의 높이 (dp) — RemoteViews 의 layout_height 에 넣는 값 */
        val rowHeightDp: Float,
    )

    private fun planToday(
        metrics: Metrics,
        box: WidgetBox,
        columns: Int,
        itemCount: Int,
    ): TodayLayout {
        val targetRows = max(1, (TODAY_MAX_ITEMS + columns - 1) / columns)

        fun fit(reserveFooter: Boolean): TodayLayout {
            val footer = if (reserveFooter) metrics.dp(14f) else 0
            val available = box.heightPx -
                metrics.todayPadding * 2 -
                metrics.todayHeaderHeight -
                metrics.todayGap -
                footer
            if (available <= 0) {
                return TodayLayout(columns, metrics.todayRowHeight, Metrics.TODAY_ROW_HEIGHT_DP)
            }

            var rows = max(1, available / metrics.todayRowHeight)
            var rowHeight = metrics.todayRowHeight
            if (rows < targetRows) {
                // 28dp 로는 18개가 모자란다 — 줄을 줄여서라도 채울 수 있는지 본다.
                val shrunk = available / targetRows
                if (shrunk >= metrics.todayMinRowHeight) {
                    rows = targetRows
                    rowHeight = shrunk
                }
            }
            // 그보다 큰 위젯은 28dp 줄로 들어가는 만큼 더 보여 준다 (표시 개수는 크기마다 다르다).
            return TodayLayout(
                capacity = rows * columns,
                rowHeightPx = rowHeight,
                rowHeightDp = rowHeight / metrics.density,
            )
        }

        val withoutFooter = fit(false)
        if (itemCount <= withoutFooter.capacity) return withoutFooter
        // "+N개 더 있어요" 줄이 들어갈 자리를 비켜 주고 다시 센다.
        return fit(true)
    }

    /**
     * 줄 높이를 실제 계산값으로 바꿔 준다 (API 31+).
     * 지원하지 않는 버전에서는 XML 에 적힌 28dp 그대로 그린다.
     */
    private fun applyRowHeight(views: RemoteViews, rootId: Int, layout: TodayLayout) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        try {
            views.setViewLayoutHeight(rootId, layout.rowHeightDp, TypedValue.COMPLEX_UNIT_DIP)
        } catch (error: Throwable) {
            // 런처·버전에 따라 지원하지 않을 수 있다 — XML 기본 높이로 그리면 된다.
            Log.w(TAG, "오늘 체크 위젯의 줄 높이를 바꾸지 못했습니다", error)
        }
    }

    private fun singleView(
        context: Context,
        appWidgetId: Int,
        dateKey: String,
        row: TodayRow,
        metrics: Metrics,
        layout: TodayLayout,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_item)
        val sidePadding = metrics.pxInt(2f)
        views.setViewPadding(R.id.rw_item_root, sidePadding, 0, sidePadding, 0)
        applyRowHeight(views, R.id.rw_item_root, layout)
        bindCell(views, R.id.rw_item_emoji, R.id.rw_item_title, R.id.rw_item_check, row, metrics)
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
        metrics: Metrics,
        layout: TodayLayout,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_item_pair)
        val halfGap = max(1, metrics.columnGap / 2)
        val sidePadding = metrics.pxInt(2f)
        views.setViewPadding(R.id.rw_pair_left, sidePadding, 0, halfGap, 0)
        views.setViewPadding(R.id.rw_pair_right, halfGap, 0, sidePadding, 0)
        applyRowHeight(views, R.id.rw_pair_root, layout)

        val left = pair[0]
        bindCell(views, R.id.rw_pair_left_emoji, R.id.rw_pair_left_title, R.id.rw_pair_left_check, left, metrics)
        views.setOnClickPendingIntent(
            R.id.rw_pair_left,
            togglePendingIntent(context, appWidgetId, left.id, dateKey),
        )

        if (pair.size > 1) {
            val right = pair[1]
            bindCell(
                views,
                R.id.rw_pair_right_emoji,
                R.id.rw_pair_right_title,
                R.id.rw_pair_right_check,
                right,
                metrics,
            )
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
        metrics: Metrics,
    ) {
        // 이모지는 폭을 고정해 두어야 두 열에서도 이름이 같은 자리에서 시작한다.
        views.setTextViewText(emojiId, row.emoji)
        views.setTextViewTextSize(emojiId, TypedValue.COMPLEX_UNIT_PX, metrics.todayEmoji)
        views.setInt(emojiId, "setWidth", metrics.todayEmojiBox)
        // 쉬는 날(안 함)은 줄 전체를 옅게 — View.setAlpha 는 RemoteViews 에서 못 쓰는 버전이 있어
        // 글자색 알파·ImageView.setImageAlpha(모든 버전에서 원격 호출 가능)로 나눠 흐린다.
        // 이모지(컬러 글리프)도 글자색의 알파를 따른다.
        themedTextColor(views, emojiId, metrics.themed) {
            if (row.resting) withAlpha(it.label, RESTING_ALPHA) else it.label
        }
        views.setInt(checkId, "setImageAlpha", if (row.resting) RESTING_ALPHA else 255)

        // 완료한 항목의 취소선은 `setPaintFlags` 대신 SpannableString 으로 넣는다
        // (Spannable 은 모든 안드로이드 버전의 RemoteViews 가 그대로 지원한다).
        views.setTextViewText(titleId, if (row.done) strikethrough(row.title) else row.title)
        views.setTextViewTextSize(titleId, TypedValue.COMPLEX_UNIT_PX, metrics.todayRowTitle)
        themedTextColor(views, titleId, metrics.themed) {
            when {
                row.done -> it.tertiary
                row.resting -> withAlpha(it.label, RESTING_ALPHA)
                else -> it.label
            }
        }

        themedBitmap(views, checkId, metrics.themed) { pal ->
            checkBitmap(Metrics(metrics.box, pal), row.done, row.color, metrics.todayCheck)
        }
    }

    /** 취소선이 그어진 이름 — RemoteViews 는 SpannableString 을 그대로 넘길 수 있다 */
    private fun strikethrough(text: String): CharSequence {
        if (text.isEmpty()) return text
        val spanned = SpannableString(text)
        spanned.setSpan(StrikethroughSpan(), 0, spanned.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        return spanned
    }

    /** 동그란 체크 — 앱의 CheckCircle 과 같은 모양(빈 링 / 루틴 색 + 흰 ✓) */
    private fun checkBitmap(
        metrics: Metrics,
        done: Boolean,
        color: Int,
        sizePx: Int = metrics.check,
    ): Bitmap {
        val size = max(8, sizePx)
        val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val center = size / 2f

        if (done) {
            paint.color = color
            paint.style = Paint.Style.FILL
            canvas.drawCircle(center, center, center - max(1f, size * 0.06f), paint)

            val check = TextPaint(Paint.ANTI_ALIAS_FLAG)
            check.color = Color.WHITE
            check.textSize = size * 0.52f
            check.isSubpixelText = true
            check.typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
            check.textAlign = Paint.Align.CENTER
            val fm = check.fontMetrics
            canvas.drawText("✓", center, center - (fm.ascent + fm.descent) / 2f, check)
        } else {
            paint.color = metrics.palette.hairline
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = max(1f, size * 0.085f)
            canvas.drawCircle(center, center, center - paint.strokeWidth, paint)
        }
        return bitmap
    }

    // ---------------------------------------------------------------- ② 달성률

    private fun buildStats(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        lite: Boolean = false,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_stats)
        val snapshot = WidgetStore.readSnapshot(context)
        val payload = snapshot?.optJSONObject("stats")
        val themed = WidgetPalette.themed(context, snapshot)
        val box = resolveBox(context, manager, appWidgetId)

        // 카드 배경은 XML drawable — 시스템 테마면 drawable-night 가 자동으로 골라진다.
        themedBackground(
            views,
            R.id.rw_stats_root,
            themed,
            R.drawable.routine_widget_bg_light,
            R.drawable.routine_widget_bg_dark,
            R.drawable.routine_widget_bg,
        )
        var hit: StatsHitLayout? = null
        themedBitmap(views, R.id.rw_stats_image, themed) { pal ->
            drawStatsCard(context, box, payload, pal, lite, themed.dual) { hit = it }
        }
        views.setViewVisibility(R.id.rw_stats_image, View.VISIBLE)
        // 폴백 문구는 Bitmap 위에 겹쳐 그려지므로 성공했을 때는 반드시 숨긴다.
        views.setViewVisibility(R.id.rw_stats_text, View.GONE)
        // 머리·빈 곳을 누르면 앱이 열린다 (루틴 칸은 아래 투명 칸이 먼저 받는다)
        openAppPendingIntent(context)?.let {
            views.setOnClickPendingIntent(R.id.rw_stats_root, it)
        }
        views.removeAllViews(R.id.rw_stats_grid)
        hit?.let { bindStatsHits(context, views, appWidgetId, box, it) }
        return views
    }

    /**
     * 달성률 칸 탭 = 오늘 체크 (iOS 의 Button(intent: ToggleRoutineIntent) 과 같은 동작).
     *
     * 달성률 카드는 Bitmap 한 장이라 칸마다 클릭을 걸 수 없어서, 같은 자리에 투명한
     * FrameLayout 칸(줄 × 열)을 겹쳐 놓고 칸마다 오늘 위젯과 같은 토글 브로드캐스트를 건다.
     * 그리드 바깥(머리·진행 막대·`+N개` 줄)은 칸이 없으므로 뒤의 카드가 받아 앱을 연다.
     */
    private fun bindStatsHits(
        context: Context,
        views: RemoteViews,
        appWidgetId: Int,
        box: WidgetBox,
        hit: StatsHitLayout,
    ) {
        if (hit.ids.isEmpty()) return
        val columns = max(1, hit.columns)
        val widthPx = box.widthPx
        val heightPx = box.heightPx
        views.setViewPadding(
            R.id.rw_stats_grid,
            (hit.left * widthPx).roundToInt().coerceIn(0, widthPx),
            (hit.top * heightPx).roundToInt().coerceIn(0, heightPx),
            ((1f - hit.right) * widthPx).roundToInt().coerceIn(0, widthPx),
            ((1f - hit.bottom) * heightPx).roundToInt().coerceIn(0, heightPx),
        )
        val dateKey = WidgetDates.todayKey()
        val rows = (hit.ids.size + columns - 1) / columns
        for (rowIndex in 0 until rows) {
            val row = RemoteViews(context.packageName, R.layout.routine_widget_stats_row)
            for (column in 0 until columns) {
                val index = rowIndex * columns + column
                if (index < hit.ids.size) {
                    val cell = RemoteViews(context.packageName, R.layout.routine_widget_stats_cell)
                    cell.setOnClickPendingIntent(
                        R.id.rw_stats_cell,
                        togglePendingIntent(context, appWidgetId, hit.ids[index], dateKey, "stats"),
                    )
                    row.addView(R.id.rw_stats_row, cell)
                } else {
                    // 마지막 줄의 빈 자리 — 클릭이 없어 뒤의 카드(앱 열기)가 받는다
                    row.addView(
                        R.id.rw_stats_row,
                        RemoteViews(context.packageName, R.layout.routine_widget_stats_blank),
                    )
                }
            }
            views.addView(R.id.rw_stats_grid, row)
        }
    }

    /**
     * 달성률 위젯 한 장 전체를 Bitmap 으로 그린다.
     *
     * RemoteViews 안에서 중첩 뷰 개수·가중치를 맞추는 대신 Canvas 로 직접 그리면
     *   · 주간 7개 점 / 월간 7열 달력 / 연간 잔디를 **실제 칸 크기(px)** 에 정확히 맞춰
     *     여백 없이 꽉 차게 그릴 수 있고,
     *   · 앱 미리보기(WidgetPreview.tsx)와 같은 비례·같은 색으로 나온다.
     * Bitmap 은 기기 밀도 그대로(→ 선명) 만들되, 아주 큰 위젯에서는 픽셀 수 상한에 맞춰
     * 살짝 줄여 RemoteViews 로 넘기는 데이터가 커지지 않게 한다.
     */
    private fun drawStatsCard(
        context: Context,
        box: WidgetBox,
        payload: JSONObject?,
        palette: WidgetPalette,
        lite: Boolean = false,
        dual: Boolean = false,
        /** 루틴 칸이 그려진 자리를 알려 준다 (투명 탭 칸을 겹치기 위해) */
        onLayout: ((StatsHitLayout) -> Unit)? = null,
    ): Bitmap {
        val maxDensity = if (lite) LITE_BITMAP_DENSITY else MAX_BITMAP_DENSITY
        val maxSide = if (lite) LITE_BITMAP_SIDE_PX else MAX_BITMAP_SIDE_PX
        // 낮/밤 두 장을 함께 넘길 때는 런처의 Bitmap 메모리 한도를 넘지 않게 한 장당 상한을 낮춘다.
        val maxPixels = when {
            lite -> LITE_BITMAP_PIXELS / (if (dual) 2 else 1)
            dual -> DUAL_BITMAP_PIXELS
            else -> MAX_BITMAP_PIXELS
        }
        // 밀도 상한 → 긴 변 상한 → 전체 픽셀 상한 순서로 줄인다 (비율은 유지).
        var density = min(box.density.coerceAtLeast(0.5f), maxDensity)
        var widthPx = box.widthDp * density
        var heightPx = box.heightDp * density
        val longestSide = max(widthPx, heightPx)
        if (longestSide > maxSide) {
            val shrink = maxSide / longestSide
            density *= shrink
            widthPx *= shrink
            heightPx *= shrink
        }
        val pixels = widthPx * heightPx
        if (pixels > maxPixels) {
            val shrink = sqrt(maxPixels / pixels).toFloat()
            density *= shrink
            widthPx *= shrink
            heightPx *= shrink
        }
        val w = max(1, widthPx.roundToInt())
        val h = max(1, heightPx.roundToInt())

        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val metrics = Metrics(WidgetBox(box.widthDp, box.heightDp, density), palette)

        // 카드 배경·테두리는 그리지 않는다 — 오늘 위젯과 똑같이 XML 배경(routine_widget_bg)이 카드를 그린다.
        // (Bitmap 에도 둥근 카드를 그리면 XML 모서리와 반지름이 달라 모서리에 곡선이 겹쳐 보였다)

        val left = metrics.padding.toFloat()
        val right = (w - metrics.padding).toFloat()
        val innerWidth = max(1f, right - left)

        if (payload == null) {
            val titlePaint = textPaint(metrics.title, palette.label, true)
            val bodyPaint = textPaint(metrics.subtitle, palette.secondary, false)
            var y = metrics.padding.toFloat()
            y = drawText(
                canvas,
                context.getString(R.string.routine_widget_stats_title),
                left,
                y,
                titlePaint,
                Paint.Align.LEFT,
            ) + metrics.px(6f)
            drawText(
                canvas,
                ellipsize(context.getString(R.string.routine_widget_open_app), bodyPaint, innerWidth),
                left,
                y,
                bodyPaint,
                Paint.Align.LEFT,
            )
            return bitmap
        }

        val ratio = payload.optDouble("ratio", 0.0).coerceIn(0.0, 1.0).toFloat()
        val completed = payload.optInt("completedTotal", 0)
        val denominator = payload.optInt("denominatorTotal", 0)
        val unit = payload.optString("unit", "회")
        val period = payload.optString("period", "week")
        val percentText = "${(ratio * 100).roundToInt()}%"
        // 헤더 합계는 일자가 아니라 체크 개수라 단위(일)를 붙이지 않는다.
        val totalText = "$completed/$denominator"

        val titlePaint = textPaint(metrics.todayTitle, palette.label, true)
        val subtitlePaint = textPaint(metrics.todaySubtitle, palette.secondary, false)
        // 작은 위젯에서는 퍼센트를 조금 줄이고 달성 일자 글자는 빼서 제목 자리를 지킨다.
        val narrow = innerWidth < metrics.px(200f)
        val percentPaint = textPaint(
            if (narrow) metrics.percent * 0.72f else metrics.percent,
            palette.label,
            true,
        )
        val countPaint = textPaint(metrics.count, palette.secondary, true)
        val showTotal = innerWidth >= metrics.px(190f)

        // 우상단은 달성 일자(`0/780일`)와 퍼센트(`0%`)를 **한 줄**로 나란히 놓는다.
        // 예전에는 두 줄로 쌓아 헤더가 높아지고 제목보다 퍼센트가 먼저 눈에 들어왔다.
        val percentWidth = percentPaint.measureText(percentText)
        val countWidth = if (showTotal) countPaint.measureText(totalText) else 0f
        val rightGap = if (showTotal) metrics.px(5f) else 0f
        val rightWidth = percentWidth + rightGap + countWidth
        val leftWidth = max(1f, innerWidth - rightWidth - metrics.gap * 2f)

        // 헤더 — 왼쪽: 제목 · 기간 / 오른쪽: 달성 일자 · 퍼센트 (한 줄)
        var y = metrics.padding.toFloat()
        val titleBottom = drawText(
            canvas,
            ellipsize(payload.optString("title"), titlePaint, leftWidth),
            left,
            y,
            titlePaint,
            Paint.Align.LEFT,
        )
        val percentBaseline = y - percentPaint.fontMetrics.ascent
        if (showTotal) {
            drawTextBaseline(
                canvas,
                ellipsize(totalText, countPaint, countWidth),
                right - percentWidth - rightGap,
                percentBaseline,
                countPaint,
                Paint.Align.RIGHT,
            )
        }
        drawTextBaseline(canvas, percentText, right, percentBaseline, percentPaint, Paint.Align.RIGHT)

        y = titleBottom + metrics.px(1f)
        val subtitleBottom = drawText(
            canvas,
            ellipsize(payload.optString("rangeLabel"), subtitlePaint, leftWidth),
            left,
            y,
            subtitlePaint,
            Paint.Align.LEFT,
        )

        val headerBottom = max(
            subtitleBottom,
            metrics.padding.toFloat() + lineHeight(percentPaint),
        )

        // 진행 막대
        var cursorY = headerBottom + metrics.gap
        val barHeight = metrics.barHeight.toFloat()
        drawProgressBar(canvas, left, cursorY, innerWidth, barHeight, ratio, palette)
        cursorY += barHeight + metrics.gap

        // 목록
        val items = WidgetStore.itemsOf(payload, "allItems")
        val totalItems = max(
            WidgetStore.itemsOf(payload, "items").length() + payload.optInt("hiddenCount", 0),
            items.length(),
        )
        val columns = statsColumns(box.widthDp, period)
        val footerHeight = lineHeight(subtitlePaint)

        var bottom = h - metrics.padding.toFloat()
        var capacity = min(
            statsCapacity(metrics, columns, bottom - cursorY, period),
            if (period == "month") monthItemCap(columns) else Int.MAX_VALUE,
        )
        var drawn = min(totalItems, capacity)
        if (totalItems > drawn) {
            bottom -= footerHeight + metrics.px(2f)
            capacity = min(
                statsCapacity(metrics, columns, bottom - cursorY, period),
                if (period == "month") monthItemCap(columns) else Int.MAX_VALUE,
            )
            drawn = min(totalItems, capacity)
        }
        val hidden = max(0, totalItems - drawn)

        if (drawn > 0 && onLayout != null) {
            val ids = ArrayList<String>(drawn)
            for (index in 0 until drawn) {
                ids.add(items.optJSONObject(index)?.optString("id").orEmpty())
            }
            onLayout(
                StatsHitLayout(
                    ids = ids,
                    columns = if (columns >= 2) columns else 1,
                    left = left / w,
                    top = cursorY / h,
                    right = (left + innerWidth) / w,
                    bottom = bottom / h,
                ),
            )
        }

        if (drawn > 0) {
            drawStatsItems(
                canvas = canvas,
                items = items,
                count = drawn,
                columns = columns,
                left = left,
                top = cursorY,
                width = innerWidth,
                height = bottom - cursorY,
                metrics = metrics,
                palette = palette,
                period = period,
                unit = unit,
            )
        }

        if (hidden > 0) {
            drawText(
                canvas,
                ellipsize("+${hidden}개 더 있어요", subtitlePaint, innerWidth),
                left,
                h - metrics.padding - footerHeight,
                subtitlePaint,
                Paint.Align.LEFT,
            )
        }
        return bitmap
    }

    /**
     * 달성률 위젯의 열 수.
     *
     * 월간은 하루를 작은 정사각 타일 하나로 접어 그려 한 칸이 낮아, 넓은 위젯
     * (Pixel 10 Pro XL 같은 4칸 폭)에서는 3열 × 6줄 = 18개까지 넣는다.
     * 주간·연간은 한 칸에 한 줄짜리 시각화가 들어가므로 2열까지만 쓴다.
     */
    private fun statsColumns(widthDp: Float, period: String): Int {
        if (period == "month" && widthDp >= THREE_COLUMN_MIN_WIDTH_DP) return 3
        return if (widthDp >= TWO_COLUMN_MIN_WIDTH_DP) 2 else 1
    }

    /** 월간 달성률은 한 화면 세로 6줄까지만 그린다 (3열이면 18개, 2열이면 12개) */
    private fun monthItemCap(columns: Int): Int {
        return MONTH_MAX_ROWS * max(1, columns)
    }

    /** 가용 높이에 들어가는 칸 수 (2·3열이면 한 줄에 그만큼) */
    private fun statsCapacity(metrics: Metrics, columns: Int, height: Float, period: String): Int {
        if (height <= 0f) return 0
        // 칸 하나에 들어가는 것은 이모지·이름 한 줄 + 기간 시각화(타일/도트/잔디)다.
        // 월간은 1~31을 작은 정사각 타일 두 줄로 접어 그리므로 한 줄이 더 낮아 더 많이 들어간다.
        val minCell = when {
            period == "month" -> if (columns > 1) metrics.px(30f) else metrics.px(26f)
            columns > 1 -> metrics.px(34f)
            else -> metrics.px(30f)
        }
        val rows = max(1, (height / minCell).toInt())
        return rows * columns
    }

    private fun drawStatsItems(
        canvas: Canvas,
        items: JSONArray,
        count: Int,
        columns: Int,
        left: Float,
        top: Float,
        width: Float,
        height: Float,
        metrics: Metrics,
        palette: WidgetPalette,
        period: String,
        unit: String,
    ) {
        if (height <= 0f || width <= 0f) return

        if (columns >= 2) {
            // 넓은 위젯: 열 수만큼 나누고 줄을 채운다 (월간 3열 × 6줄 = 18개).
            val rows = max(1, (count + columns - 1) / columns)
            val columnGap = metrics.columnGap.toFloat()
            val rowGap = max(1f, metrics.px(3f))
            val cellWidth = max(1f, (width - columnGap * (columns - 1)) / columns)
            val cellHeight = max(1f, (height - rowGap * (rows - 1)) / rows)
            for (index in 0 until count) {
                val item = items.optJSONObject(index) ?: continue
                val cx = left + (index % columns) * (cellWidth + columnGap)
                val cy = top + (index / columns) * (cellHeight + rowGap)
                drawStatsCell(canvas, item, cx, cy, cellWidth, cellHeight, metrics, palette, period, unit)
            }
        } else {
            // 1열: 미리보기와 같은 한 줄 구성
            val rowGap = metrics.rowGap.toFloat()
            val rowHeight = max(1f, (height - rowGap * (count - 1)) / count)
            for (index in 0 until count) {
                val item = items.optJSONObject(index) ?: continue
                drawStatsRow(
                    canvas,
                    item,
                    left,
                    top + index * (rowHeight + rowGap),
                    width,
                    rowHeight,
                    metrics,
                    palette,
                    period,
                    unit,
                )
            }
        }
    }

    /** 1열 달성률 한 줄: 이모지 · 이름 · 기간 시각화 · 달성 수 */
    private fun drawStatsRow(
        canvas: Canvas,
        item: JSONObject,
        left: Float,
        top: Float,
        width: Float,
        height: Float,
        metrics: Metrics,
        palette: WidgetPalette,
        period: String,
        unit: String,
    ) {
        if (height < 2f) return
        val color = WidgetStyle.parse(item.optString("color"), palette.label)
        val gap = max(metrics.px(3f), metrics.rowTitle * 0.4f)
        val paddingH = max(metrics.px(4f), metrics.padding * 0.4f)
        val innerLeft = left + paddingH
        val innerRight = left + width - paddingH

        val centerY = top + height / 2f
        val emojiPaint = textPaint(metrics.emoji, palette.label, false)
        drawTextCentered(canvas, item.optString("emoji"), innerLeft + metrics.emojiBox / 2f, centerY, emojiPaint)

        val titleLeft = innerLeft + metrics.emojiBox + gap
        // 월간은 타일이 곧 달성 일자라 `0/26일` 글자를 쓰지 않는다 (주간·연간만 주간 목표를 적는다).
        val showCount = width >= metrics.px(210f) && period != "month"
        val countWidth = if (showCount) metrics.px(44f) else 0f
        val countGap = if (showCount) gap else 0f
        val vizRight = innerRight - countWidth - countGap

        val titlePaint = textPaint(metrics.rowTitle, palette.label, true)
        when (period) {
            "week" -> {
                val vizWidth = weekDotsWidth(metrics, height)
                val titleWidth = max(1f, vizRight - vizWidth - gap - titleLeft)
                drawText(
                    canvas,
                    ellipsize(item.optString("title"), titlePaint, titleWidth),
                    titleLeft,
                    centerY - lineHeight(titlePaint) / 2f,
                    titlePaint,
                    Paint.Align.LEFT,
                )
                drawWeekDots(
                    canvas = canvas,
                    item = item,
                    left = vizRight - vizWidth,
                    right = vizRight,
                    centerY = centerY,
                    rowHeight = height,
                    metrics = metrics,
                    color = color,
                    palette = palette,
                )
            }
            "month" -> {
                // 소형 위젯은 카드가 좁아 16열이면 제목 자리를 다 잡아먹는다 — 11열×3줄로 더 좁게 접는다.
                val narrow = width < metrics.px(210f)
                val columns = if (narrow) 11 else MONTH_COLUMNS
                val rows = if (narrow) 3 else MONTH_ROWS
                val maxCell = if (narrow) metrics.px(3.4f) else metrics.px(6f)
                val vizWidth = monthGridWidth(metrics, height, columns, rows, maxCell)
                val titleWidth = max(1f, vizRight - vizWidth - gap - titleLeft)
                drawText(
                    canvas,
                    ellipsize(item.optString("title"), titlePaint, titleWidth),
                    titleLeft,
                    centerY - lineHeight(titlePaint) / 2f,
                    titlePaint,
                    Paint.Align.LEFT,
                )
                drawMonthDots(
                    canvas = canvas,
                    item = item,
                    left = vizRight - vizWidth,
                    right = vizRight,
                    top = top,
                    height = height,
                    metrics = metrics,
                    color = color,
                    palette = palette,
                    maxCell = maxCell,
                    columns = columns,
                    rows = rows,
                )
            }
            "year" -> {
                val titleWidth = min(metrics.titleColumn.toFloat(), max(1f, vizRight - titleLeft - gap))
                drawText(
                    canvas,
                    ellipsize(item.optString("title"), titlePaint, titleWidth),
                    titleLeft,
                    centerY - lineHeight(titlePaint) / 2f,
                    titlePaint,
                    Paint.Align.LEFT,
                )
                drawYearGrass(
                    canvas = canvas,
                    item = item,
                    left = titleLeft + titleWidth + gap,
                    right = vizRight,
                    top = top,
                    height = height,
                    metrics = metrics,
                    color = color,
                    palette = palette,
                )
            }
            else -> {
                val titleWidth = max(1f, vizRight - titleLeft)
                drawText(
                    canvas,
                    ellipsize(item.optString("title"), titlePaint, titleWidth),
                    titleLeft,
                    centerY - lineHeight(titlePaint) / 2f,
                    titlePaint,
                    Paint.Align.LEFT,
                )
            }
        }

        if (showCount) {
            val countPaint = textPaint(
                metrics.count,
                if (item.optBoolean("isGoalReached", false)) color else palette.secondary,
                true,
            )
            val text = "${item.optInt("count", 0)}/${item.optInt("denominator", 0)}$unit"
            drawText(
                canvas,
                text,
                innerRight,
                centerY - lineHeight(countPaint) / 2f,
                countPaint,
                Paint.Align.RIGHT,
            )
        }
    }

    /**
     * 달성률 그리드 한 칸: 위(이모지·이름, 주간·연간은 개수까지) + 아래(기간 시각화).
     *
     * 월간은 달성 일자(`0/26일`) 글자를 빽빼고, 정사각 타일을 **이모지 아래에 왼쪽부터**
     * 채운다 — 타일 자체가 달성 기록이라 숫자를 다시 적을 필요가 없다.
     */
    private fun drawStatsCell(
        canvas: Canvas,
        item: JSONObject,
        left: Float,
        top: Float,
        width: Float,
        height: Float,
        metrics: Metrics,
        palette: WidgetPalette,
        period: String,
        unit: String,
    ) {
        if (height < 6f || width < 12f) return
        val color = WidgetStyle.parse(item.optString("color"), palette.label)
        val paddingH = max(metrics.px(4f), metrics.padding * 0.35f)
        val paddingV = max(metrics.px(2f), metrics.rowGap * 0.5f)
        val innerLeft = left + paddingH
        val innerWidth = max(1f, width - paddingH * 2)

        val roomy = height >= metrics.px(46f)
        val topRow = if (roomy) metrics.px(17f) else metrics.px(15f)
        // 오늘 위젯 줄과 같은 글자 크기·굵기 (Typeface.BOLD, 가짜 볼드 없음)
        val emojiSize = metrics.todayEmoji
        val titleSize = metrics.todayRowTitle
        val countSize = if (roomy) metrics.px(10f) else metrics.px(9.5f)
        val emojiWidth = if (roomy) metrics.px(18f) else metrics.px(16f)
        // 월간은 타일이 곧 달성 기록이라 개수 글자를 쓰지 않는다.
        val showCount = period != "month"

        val topY = top + paddingV
        drawTextCentered(
            canvas,
            item.optString("emoji"),
            innerLeft + emojiWidth / 2f,
            topY + topRow / 2f,
            textPaint(emojiSize, palette.label, false),
        )

        val countPaint = textPaint(
            countSize,
            if (item.optBoolean("isGoalReached", false)) color else palette.secondary,
            true,
        )
        val countText = "${item.optInt("count", 0)}/${item.optInt("denominator", 0)}$unit"
        val countWidth = if (showCount) countPaint.measureText(countText) else 0f
        val titlePaint = textPaint(titleSize, palette.label, true)
        val titleLeft = innerLeft + emojiWidth + metrics.px(2f)
        val titleRight = left + width - paddingH - countWidth - if (showCount) metrics.px(3f) else 0f
        drawText(
            canvas,
            ellipsize(item.optString("title"), titlePaint, max(1f, titleRight - titleLeft)),
            titleLeft,
            topY + (topRow - lineHeight(titlePaint)) / 2f,
            titlePaint,
            Paint.Align.LEFT,
        )
        if (showCount) {
            drawText(
                canvas,
                countText,
                left + width - paddingH,
                topY + (topRow - lineHeight(countPaint)) / 2f,
                countPaint,
                Paint.Align.RIGHT,
            )
        }

        val vizTop = topY + topRow + metrics.px(3f)
        val vizHeight = max(metrics.px(6f), height - paddingV * 2 - topRow - metrics.px(3f))
        when (period) {
            "week" -> drawWeekDots(
                canvas = canvas,
                item = item,
                left = innerLeft,
                right = innerLeft + innerWidth,
                centerY = vizTop + vizHeight / 2f,
                rowHeight = vizHeight,
                metrics = metrics,
                color = color,
                palette = palette,
            )
            "month" -> drawMonthDots(
                canvas = canvas,
                item = item,
                left = innerLeft,
                right = innerLeft + innerWidth,
                top = vizTop,
                height = vizHeight,
                metrics = metrics,
                color = color,
                palette = palette,
                maxCell = metrics.px(6f),
                fromLeft = true,
            )
            "year" -> drawYearGrass(
                canvas = canvas,
                item = item,
                left = innerLeft,
                right = innerLeft + innerWidth,
                top = vizTop,
                height = vizHeight,
                metrics = metrics,
                color = color,
                palette = palette,
            )
        }
    }

    // ---------------------------------------------------------------- 기간 시각화

    /** 주간 점 하나의 지름 (줄 높이에 맞춰 줄어든다) */
    private fun weekDotSize(metrics: Metrics, rowHeight: Float): Float {
        val byHeight = (rowHeight - metrics.px(12f)) * 0.5f
        return max(metrics.px(3f), min(metrics.px(10f), byHeight))
    }

    private fun weekDotsWidth(metrics: Metrics, rowHeight: Float): Float {
        val dot = weekDotSize(metrics, rowHeight)
        val gap = max(metrics.px(1.5f), dot * 0.28f)
        return dot * 7 + gap * 6
    }

    /** 월~일 7개 점 — 완료한 날은 루틴 색, 나머지는 얇은 링 */
    private fun drawWeekDots(
        canvas: Canvas,
        item: JSONObject,
        left: Float,
        right: Float,
        centerY: Float,
        rowHeight: Float,
        metrics: Metrics,
        color: Int,
        palette: WidgetPalette,
    ) {
        val days = item.optJSONArray("completedDays") ?: return
        val count = min(7, days.length())
        if (count <= 0 || right <= left) return

        var dot = weekDotSize(metrics, rowHeight)
        var gap = max(metrics.px(1.5f), dot * 0.28f)
        val width = right - left
        // 가로가 모자라면 점을 줄여 7개가 꼭 들어가게 한다.
        val byWidth = (width - gap * (count - 1)) / count
        if (byWidth < dot) {
            dot = max(metrics.px(2f), byWidth)
            gap = max(metrics.px(1f), dot * 0.28f)
        }

        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        fill.style = Paint.Style.FILL
        val ring = Paint(Paint.ANTI_ALIAS_FLAG)
        ring.style = Paint.Style.STROKE
        ring.strokeWidth = max(1f, metrics.px(1f))
        ring.color = palette.hairline

        val radius = dot * 0.35f
        var x = right - (dot * count + gap * (count - 1))
        val half = dot / 2f
        val restDays = item.optJSONArray("restDays")
        for (index in 0 until count) {
            val rect = RectF(x, centerY - half, x + dot, centerY + half)
            if (days.optBoolean(index, false)) {
                fill.color = color
                canvas.drawRoundRect(rect, radius, radius, fill)
            } else if (WidgetDates.containsWeekday(restDays, (index + 1) % 7)) {
                // 쉬는 날(안 함)은 테두리 없는 옅은 칸 (월=0 … 일=6 → 일=0 … 토=6)
                fill.color = palette.track
                fill.alpha = RESTING_ALPHA
                canvas.drawRoundRect(rect, radius, radius, fill)
                fill.alpha = 255
            } else {
                canvas.drawRoundRect(rect, radius, radius, ring)
            }
            x += dot + gap
        }
    }

    /** 월간 점 하나의 크기 — 여러 줄이 줄 높이에 꼭 들어가는 크기 (규격 상한 포함) */
    private fun monthCellSize(metrics: Metrics, rowHeight: Float, rows: Int, maxCell: Float): Float {
        val gap = metrics.px(1f)
        val byHeight = (rowHeight - gap * (rows - 1)) / rows
        return max(metrics.px(1.5f), min(maxCell, byHeight))
    }

    private fun monthGridWidth(
        metrics: Metrics,
        rowHeight: Float,
        columns: Int,
        rows: Int,
        maxCell: Float,
    ): Float {
        val cell = monthCellSize(metrics, rowHeight - metrics.px(2f), rows, maxCell)
        return cell * columns + metrics.px(1f) * (columns - 1)
    }

    /**
     * 월간 미니 표시 — 1일~말일을 **작은 정사각형 여러 줄(기본 16열 × 2줄, 소형 11열 × 3줄)** 로 접어 그린다.
     *
     * 예전에는 7열 × 5~6줄짜리 가로로 넓은 사각박스라 루틴 한 줄의 높이가 크게 잡혀
     * 위젯에 들어가는 루틴 수가 적었다. 연간 잔디와 같은 점 모양으로 바꾸면서
     * 같은 높이에 두 배 남짓 많은 루틴이 들어간다. 오늘은 포인트 색 테두리로 표시.
     */
    private fun drawMonthDots(
        canvas: Canvas,
        item: JSONObject,
        left: Float,
        right: Float,
        top: Float,
        height: Float,
        metrics: Metrics,
        color: Int,
        palette: WidgetPalette,
        maxCell: Float,
        columns: Int = MONTH_COLUMNS,
        rows: Int = MONTH_ROWS,
        /** 타일 줄을 왼쪽에 붙일지 — 그리드 칸에서는 이모지 아래(왼쪽)에 붙인다 */
        fromLeft: Boolean = false,
    ) {
        val cells = item.optJSONArray("monthCells") ?: return
        val total = cells.length()
        if (total <= 0 || right <= left || height <= 0f) return

        // 달 시작 전 빈칸(null)은 빼고 1~말일만 날짜 순서로 모은다.
        val days = ArrayList<JSONObject>(total)
        for (index in 0 until total) {
            cells.optJSONObject(index)?.let { days.add(it) }
        }
        if (days.isEmpty()) return

        val gap = metrics.px(1f)
        val byWidth = (right - left - gap * (columns - 1)) / columns
        val byHeight = (height - gap * (rows - 1)) / rows
        val cell = max(metrics.px(1.5f), min(min(maxCell, byWidth), byHeight))
        val gridWidth = cell * columns + gap * (columns - 1)
        val gridHeight = cell * rows + gap * (rows - 1)
        val startX = if (fromLeft) left else right - gridWidth
        val startY = top + (height - gridHeight) / 2f
        val radius = max(0.8f, cell * 0.28f)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.style = Paint.Style.FILL
        val ring = Paint(Paint.ANTI_ALIAS_FLAG)
        ring.style = Paint.Style.STROKE
        ring.strokeWidth = max(1f, metrics.px(1f))
        // 오늘 칸 테두리는 그 루틴의 포인트 색
        ring.color = color

        // 쉬는 요일: 1일의 요일을 한 번만 구하고 나머지는 날짜로 이어 센다
        val restDays = item.optJSONArray("restDays")
        val firstWeekday = if (restDays != null && restDays.length() > 0) {
            WidgetDates.sundayWeekday(days[0].optString("dateKey"))
        } else {
            null
        }
        val firstDay = days[0].optInt("day", 1)

        for (index in days.indices) {
            val day = days[index]
            val x = startX + (index % columns) * (cell + gap)
            val y = startY + (index / columns) * (cell + gap)
            val rect = RectF(x, y, x + cell, y + cell)
            val done = day.optBoolean("done", false)
            val isFuture = day.optBoolean("isFuture", false)
            val resting = firstWeekday != null &&
                WidgetDates.containsWeekday(restDays, (firstWeekday + day.optInt("day", 1) - firstDay + 70) % 7)

            paint.color = if (done) color else palette.track
            paint.alpha = if (!done && (isFuture || resting)) 115 else 255
            canvas.drawRoundRect(rect, radius, radius, paint)
            paint.alpha = 255

            if (day.optBoolean("isToday", false)) {
                canvas.drawRoundRect(rect, radius, radius, ring)
            }
        }
    }

    /** 연간 미니 잔디 — 열 = 한 주, 행 = 월~일 */
    private fun drawYearGrass(
        canvas: Canvas,
        item: JSONObject,
        left: Float,
        right: Float,
        top: Float,
        height: Float,
        metrics: Metrics,
        color: Int,
        palette: WidgetPalette,
    ) {
        val weeks = item.optJSONArray("yearWeeks") ?: return
        val count = weeks.length()
        if (count <= 0 || right <= left || height <= 0f) return

        val gapRatio = 0.22f
        val byWidth = (right - left) / (count + (count - 1) * gapRatio)
        val byHeight = height / 7f
        val cell = max(metrics.px(1f), min(min(metrics.px(5f), byWidth), byHeight))
        val gap = max(metrics.px(0.5f), cell * gapRatio)
        val width = cell * count + gap * (count - 1)
        val gridHeight = cell * 7 + gap * 6
        val startX = right - width
        val startY = top + (height - gridHeight) / 2f
        val radius = max(0.5f, cell / 4f)

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.style = Paint.Style.FILL
        val restDays = item.optJSONArray("restDays")
        // 행 = 월~일 → 쉬는 요일 값(일=0 … 토=6)
        val restRow = BooleanArray(7) { WidgetDates.containsWeekday(restDays, (it + 1) % 7) }

        for (weekIndex in 0 until count) {
            val week = weeks.optJSONObject(weekIndex) ?: continue
            val days = week.optJSONArray("days") ?: continue
            val x = startX + weekIndex * (cell + gap)
            for (dayIndex in 0 until min(7, days.length())) {
                val day = days.optJSONObject(dayIndex) ?: continue
                if (!day.optBoolean("inYear", true)) continue
                val done = day.optBoolean("done", false)
                val isFuture = day.optBoolean("isFuture", false)
                val y = startY + dayIndex * (cell + gap)
                paint.color = if (done) color else palette.track
                paint.alpha = if (!done && (isFuture || restRow[dayIndex])) 102 else 255
                canvas.drawRoundRect(
                    RectF(x, y, x + cell, y + cell),
                    radius,
                    radius,
                    paint,
                )
            }
        }
        paint.alpha = 255
    }

    private fun drawProgressBar(
        canvas: Canvas,
        left: Float,
        top: Float,
        width: Float,
        height: Float,
        ratio: Float,
        palette: WidgetPalette,
    ) {
        if (width <= 0f || height <= 0f) return
        val radius = height / 2f
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.color = palette.track
        canvas.drawRoundRect(RectF(left, top, left + width, top + height), radius, radius, paint)

        val filled = width * ratio.coerceIn(0f, 1f)
        if (filled > 0f) {
            paint.color = palette.tint
            canvas.drawRoundRect(
                RectF(left, top, left + max(filled, height), top + height),
                radius,
                radius,
                paint,
            )
        }
    }

    // ---------------------------------------------------------------- 텍스트·도형 도우미

    private fun textPaint(sizePx: Float, color: Int, bold: Boolean): TextPaint {
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
        paint.textSize = max(1f, sizePx)
        paint.color = color
        paint.isSubpixelText = true
        paint.typeface = if (bold) {
            Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        } else {
            Typeface.DEFAULT
        }
        // 가짜 볼드(isFakeBoldText)는 쓰지 않는다 — 오늘 위젯의 textStyle="bold" 와 같은 굵기로 맞춘다.
        return paint
    }

    private fun lineHeight(paint: Paint): Float {
        val fm = paint.fontMetrics
        return max(1f, fm.descent - fm.ascent)
    }

    /** text 를 (x, top) 에서부터 그린다. top 은 글자 상자의 위쪽. 그린 뒤의 아래 좌표를 돌려준다. */
    private fun drawText(
        canvas: Canvas,
        text: CharSequence,
        x: Float,
        top: Float,
        paint: TextPaint,
        align: Paint.Align,
    ): Float {
        paint.textAlign = align
        val baseline = top - paint.fontMetrics.ascent
        if (text.isNotEmpty()) {
            canvas.drawText(text, 0, text.length, x, baseline, paint)
        }
        return top + lineHeight(paint)
    }

    private fun drawTextCentered(canvas: Canvas, text: String, cx: Float, cy: Float, paint: TextPaint) {
        if (text.isEmpty()) return
        paint.textAlign = Paint.Align.CENTER
        val fm = paint.fontMetrics
        canvas.drawText(text, cx, cy - (fm.ascent + fm.descent) / 2f, paint)
    }

    /** text 를 주어진 baseline 에 그린다 — 크기가 다른 글자를 같은 줄에 나란히 놓을 때 */
    private fun drawTextBaseline(
        canvas: Canvas,
        text: CharSequence,
        x: Float,
        baseline: Float,
        paint: TextPaint,
        align: Paint.Align,
    ) {
        paint.textAlign = align
        if (text.isNotEmpty()) {
            canvas.drawText(text, 0, text.length, x, baseline, paint)
        }
    }

    private fun ellipsize(text: String, paint: TextPaint, maxWidth: Float): CharSequence {
        if (text.isEmpty() || maxWidth <= 0f) return ""
        if (paint.measureText(text) <= maxWidth) return text
        return TextUtils.ellipsize(text, paint, maxWidth, TextUtils.TruncateAt.END)
    }

    // ---------------------------------------------------------------- 위젯 크기 읽기

    /**
     * 홈 화면에서 사용자가 정한 **실제 위젯 크기**를 dp 로 읽는다.
     *
     * 런처의 옵션 네 값은 방향에 따라 의미가 다르다 (AppWidgetManager 문서).
     *   · 세로(portrait)  : 폭 = MIN_WIDTH , 높이 = MAX_HEIGHT
     *   · 가로(landscape) : 폭 = MAX_WIDTH , 높이 = MIN_HEIGHT
     * 예전처럼 폭·높이 모두 네 값 중 **큰 것**을 쓰면, 가로 방향의 폭과 세로 방향의 높이를
     * 섞어서 실제보다 훨씬 넓고 납작한 상자(예: 7:1)를 만들 수 있었다. 그러면 달성률 위젯의
     * Bitmap 이 실제 뷰와 다른 비율로 그려져 글자가 세로로 짜부라져 보인다.
     * 그래서 지금 화면 방향에 맞는 두 값만 쓰고, 그래도 비정상적인 비율이 나오면
     * 높이를 폭에 맞춰 보정해 어떤 런처에서도 심하게 찌그러지지 않게 한다.
     * Android 12+ 는 `OPTION_APPWIDGET_SIZES`(가질 수 있는 칸 크기 목록)도 주므로,
     * 계산한 값과 가장 가까운 실제 칸 크기로 마지막에 맞춰 준다.
     */
    private fun resolveBox(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
    ): WidgetBox {
        val density = context.resources.displayMetrics.density.let { if (it <= 0f) 1f else it }
        val options: Bundle? = try {
            manager.getAppWidgetOptions(appWidgetId)
        } catch (error: Throwable) {
            null
        }

        val minWidth = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) ?: 0
        val maxWidth = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0) ?: 0
        val minHeight = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0) ?: 0
        val maxHeight = options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) ?: 0

        val portrait = context.resources.configuration.orientation != Configuration.ORIENTATION_LANDSCAPE
        var widthDp = (if (portrait) minWidth else maxWidth).toFloat()
        var heightDp = (if (portrait) maxHeight else minHeight).toFloat()
        // 방향에 맞는 값이 비어 있는 런처도 있다 — 그때만 네 값 중 큰 쪽으로 되돌아간다.
        if (widthDp <= 0f) widthDp = max(minWidth, maxWidth).toFloat()
        if (heightDp <= 0f) heightDp = max(minHeight, maxHeight).toFloat()

        // 크기 보정은 '있으면 좋은' 단계다. 여기서 나는 예외 때문에 위젯 전체가
        // 그려지지 않으면 안 되므로 실패하면 min/max 값 그대로 쓴다.
        try {
            snapToAvailableSizes(options, widthDp, heightDp)?.let { snapped ->
                widthDp = snapped.first
                heightDp = snapped.second
            }
        } catch (error: Throwable) {
            // 위에서 계산한 min/max 크기를 그대로 쓴다.
        }

        if (widthDp <= 0f) widthDp = FALLBACK_WIDTH_DP
        if (heightDp <= 0f) heightDp = FALLBACK_HEIGHT_DP

        widthDp = widthDp.coerceIn(MIN_WIDTH_DP, MAX_WIDTH_DP)
        heightDp = heightDp.coerceIn(MIN_HEIGHT_DP, MAX_HEIGHT_DP)

        // ★ 가로:세로가 비정상으로 벌어지면(런처가 엉뚱한 값을 준 경우) 높이를 폭에 맞춰 보정한다.
        //   Bitmap 은 이 비율로 그려지고 ImageView 는 fitCenter 로 비율을 지켜 그리므로,
        //   여기서 비율만 정상 범위로 들어오면 글자가 짜부라지는 일이 없다.
        val ratio = widthDp / heightDp
        if (ratio > MAX_ASPECT) {
            heightDp = widthDp / MAX_ASPECT
        } else if (ratio < 1f / MAX_ASPECT) {
            widthDp = heightDp * MAX_ASPECT
        }

        return WidgetBox(widthDp = widthDp, heightDp = heightDp, density = density)
    }

    /** Android 12+ 의 `OPTION_APPWIDGET_SIZES` 중 지금 크기와 가장 가까운 칸 크기로 맞춘다 */
    @Suppress("DEPRECATION")
    private fun snapToAvailableSizes(
        options: Bundle?,
        widthDp: Float,
        heightDp: Float,
    ): Pair<Float, Float>? {
        if (options == null) return null
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
        if (widthDp <= 0f || heightDp <= 0f) return null

        var snapped: Pair<Float, Float>? = null
        try {
            // ★ 이 목록의 원소는 Rect 가 아니다!
            //   AppWidgetManager 문서: OPTION_APPWIDGET_SIZES = "A bundle extra (List<SizeF>)"
            //   (API 31~35 기기·런처는 `android.util.Size`, 36+ AOSP 는 `SizeF`) 
            //   예전 코드는 `ArrayList<Rect>` 로 받아 `rect.width()` 를 불렀기 때문에
            //   원소를 꺼내는 순간 `ClassCastException(Size → Rect)` 이 났고, 그 예외가
            //   resolveBox → buildToday/buildStats 를 통째로 죽여서 두 위젯이 모두
            //   초기 레이아웃(제목만 있는 흰 카드 / 투명 프레임)에 머물렀다.
            //   그래서 원소 타입을 확인해 Size·SizeF·Rect 를 모두 받고, 목록 형태가
            //   예상과 달라도(어떤 예외가 나도) 크기 계산은 min/max 값으로 계속 간다.
            val entries: List<*>? = options.getParcelableArrayList<Parcelable>(
                AppWidgetManager.OPTION_APPWIDGET_SIZES,
            )

            if (!entries.isNullOrEmpty()) {
                var bestWidth = 0
                var bestHeight = 0
                var bestDistance = Float.MAX_VALUE
                for (entry in entries) {
                    val candidate: Pair<Float, Float>? = when (entry) {
                        is Size -> Pair(entry.width.toFloat(), entry.height.toFloat())
                        is SizeF -> Pair(entry.width, entry.height)
                        is Rect -> Pair(entry.width().toFloat(), entry.height().toFloat())
                        else -> null
                    }
                    if (candidate == null) continue
                    val candidateWidth = candidate.first
                    val candidateHeight = candidate.second
                    if (candidateWidth <= 0f || candidateHeight <= 0f) continue
                    val distance = abs(candidateWidth - widthDp) + abs(candidateHeight - heightDp)
                    if (distance < bestDistance) {
                        bestDistance = distance
                        bestWidth = candidateWidth.roundToInt()
                        bestHeight = candidateHeight.roundToInt()
                    }
                }
                // 너무 멀면(런처가 엉뚱한 목록을 준 경우) 그대로 둔다.
                if (bestWidth > 0 && bestHeight > 0 &&
                    bestDistance <= (widthDp + heightDp) * 0.35f
                ) {
                    snapped = Pair(bestWidth.toFloat(), bestHeight.toFloat())
                }
            }
        } catch (error: Throwable) {
            snapped = null
        }
        return snapped
    }

    // ---------------------------------------------------------------- 공통

    /** 글자색 — 낮/밤 두 벌이면 런처가 기기 테마에 맞춰 고른다 (안드로이드 12+) */
    private fun themedTextColor(
        views: RemoteViews,
        viewId: Int,
        themed: ThemedPalette,
        pick: (WidgetPalette) -> Int,
    ) {
        val night = themed.night
        if (night != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            views.setColorInt(viewId, "setTextColor", pick(themed.day), pick(night))
        } else {
            views.setTextColor(viewId, pick(themed.current))
        }
    }

    /** Bitmap — 낮/밤 두 장이면 setIcon 의 night 버전으로 넘긴다 (안드로이드 12+) */
    private fun themedBitmap(
        views: RemoteViews,
        viewId: Int,
        themed: ThemedPalette,
        draw: (WidgetPalette) -> Bitmap,
    ) {
        val night = themed.night
        if (night != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            views.setIcon(
                viewId,
                "setImageIcon",
                Icon.createWithBitmap(draw(themed.day)),
                Icon.createWithBitmap(draw(night)),
            )
        } else {
            views.setImageViewBitmap(viewId, draw(themed.current))
        }
    }

    /** 배경 drawable — 시스템 테마면 drawable-night 가 있는 자동 리소스, 고정이면 그 테마 리소스 */
    private fun themedBackground(
        views: RemoteViews,
        viewId: Int,
        themed: ThemedPalette,
        lightRes: Int,
        darkRes: Int,
        autoRes: Int,
    ) {
        val res = when {
            themed.dual -> autoRes
            themed.current.isDark -> darkRes
            else -> lightRes
        }
        views.setInt(viewId, "setBackgroundResource", res)
    }

    private fun messageView(
        context: Context,
        message: String,
        palette: WidgetPalette,
        metrics: Metrics,
    ): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.routine_widget_message)
        views.setTextViewText(R.id.rw_message, message)
        if (metrics.themed.dual) {
            themedTextColor(views, R.id.rw_message, metrics.themed) { it.secondary }
        } else {
            views.setTextColor(R.id.rw_message, palette.secondary)
        }
        views.setTextViewTextSize(R.id.rw_message, TypedValue.COMPLEX_UNIT_PX, metrics.todaySubtitle)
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
        /** 어느 위젯의 칸인지 — `today` / `stats` (같은 루틴이라도 다른 PendingIntent 가 되게) */
        source: String = "today",
    ): PendingIntent {
        val intent = Intent(context, TodayWidgetProvider::class.java).apply {
            action = TodayWidgetProvider.ACTION_TOGGLE
            // 위젯·루틴마다 다른 PendingIntent 가 되도록 data 를 붙인다 (data 가 다르면 서로 덮어쓰지 않는다).
            data = Uri.parse(
                "dailyroutine://widget/$source/$appWidgetId/${Uri.encode(routineId)}/$dateKey",
            )
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
            putExtra(TodayWidgetProvider.EXTRA_ROUTINE_ID, routineId)
            putExtra(TodayWidgetProvider.EXTRA_SOURCE, source)
        }
        return PendingIntent.getBroadcast(
            context,
            (if (source == "stats") 0x5000_0000 else 0) xor (appWidgetId * 197 + routineId.hashCode()),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }
}
