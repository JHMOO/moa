package __WIDGET_PACKAGE__

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * 앱(JS) → 위젯 새로고침 다리.
 *
 * 앱이 위젯 스냅샷 파일을 새로 쓴 직후 `refreshWidgets()` 를 부르면
 * 홈 화면 위젯이 바로 다시 그려진다. 이 모듈이 없어도 위젯은 동작하고
 * (30분 주기·날짜 변경·위젯 탭 때 다시 그린다), 앱 화면도 그대로 동작한다.
 */
class RoutineWidgetModule(
    reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "RoutineWidget"

    @ReactMethod
    fun refreshWidgets() {
        try {
            WidgetRender.updateAll(reactApplicationContext)
        } catch (error: Exception) {
            // 위젯이 없거나 갱신에 실패해도 앱 동작에는 영향이 없다.
        }
    }
}
