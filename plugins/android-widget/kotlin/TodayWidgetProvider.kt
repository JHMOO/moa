package __WIDGET_PACKAGE__

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle

/**
 * ① 오늘 루틴 체크 위젯.
 *
 * 위젯의 루틴을 누르면(달성률 위젯의 루틴 칸도 같은 브로드캐스트) 이 리시버가 받아
 * 스냅샷(snapshot.json)의 오늘 체크·달성률·횟수를 바로 고치고, 앱에 넘길 기록(pending.json)도
 * 함께 남긴다. 다시 그리기는 **누른 위젯만** 한다 — 오늘 위젯 탭이면 달성률 위젯의
 * 큰 Bitmap 을 다시 그리지 않는다 (달성률 데이터는 스냅샷 파일에 이미 반영됐고,
 * 달성률 위젯 화면은 다음 갱신 주기·앱 새로고침 때 맞춰진다. iOS 1단계와 같은 규칙).
 * 앱을 열면 pending.json 을 읽어 실제 기록에 합친다.
 */
class TodayWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        for (appWidgetId in appWidgetIds) {
            WidgetRender.renderTodayWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle,
    ) {
        WidgetRender.renderTodayWidget(context, appWidgetManager, appWidgetId)
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_TOGGLE -> {
                val routineId = intent.getStringExtra(EXTRA_ROUTINE_ID)
                if (!routineId.isNullOrEmpty()) {
                    WidgetStore.toggle(context, routineId)
                    // 오늘 체크 상태는 오늘 위젯이 보여 주므로 항상 다시 그리고,
                    // 달성률 위젯은 그 위젯에서 눌렀을 때만 다시 그린다.
                    WidgetRender.updateToday(context)
                    if (toggleSource(intent) == "stats") {
                        WidgetRender.updateStats(context)
                    }
                }
                return
            }

            ACTION_MIDNIGHT,
            Intent.ACTION_DATE_CHANGED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED -> {
                // 날짜가 바뀌면 오늘 체크 상태를 새로 그린다 (달성률 위젯도 함께).
                WidgetRender.updateAll(context)
                return
            }
        }
        super.onReceive(context, intent)
    }

    /** 탭이 어느 위젯에서 왔는지 — extra 가 없으면(갱신 전 화면) data URI 의 첫 칸을 본다 */
    private fun toggleSource(intent: Intent): String {
        intent.getStringExtra(EXTRA_SOURCE)?.let { return it }
        val segments = intent.data?.pathSegments ?: return "today"
        return if (segments.isNotEmpty()) segments[0] else "today"
    }

    companion object {
        const val ACTION_TOGGLE = "__APP_PACKAGE__.widget.action.TOGGLE_TODAY"
        /** 탭이 온 위젯 — `today` / `stats` (WidgetRender.togglePendingIntent 가 넣는다) */
        const val EXTRA_SOURCE = "widget_source"
        /** 다음 자정에 스스로 다시 그리기 위한 알람 (DATE_CHANGED 는 Android 8+ 에서 오지 않는다) */
        const val ACTION_MIDNIGHT = "__APP_PACKAGE__.widget.action.MIDNIGHT"
        const val EXTRA_ROUTINE_ID = "routine_id"
    }
}
