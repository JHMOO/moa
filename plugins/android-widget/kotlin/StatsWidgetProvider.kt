package __WIDGET_PACKAGE__

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.os.Bundle

/**
 * ② 달성률 위젯.
 *
 * 앱의 위젯 설정에서 고른 기간(주간·월간·연간)과 루틴별 달성률·컬러를 그대로 그린다.
 * 루틴 칸을 누르면 그 루틴의 오늘 체크를 바꾼다 (TodayWidgetProvider.ACTION_TOGGLE 로 같은 길을 탄다).
 * 머리·빈 곳을 누르면 앱이 열린다.
 */
class StatsWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray,
    ) {
        for (appWidgetId in appWidgetIds) {
            WidgetRender.renderStatsWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle,
    ) {
        WidgetRender.renderStatsWidget(context, appWidgetManager, appWidgetId)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
    }
}
