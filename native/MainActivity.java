package com.zonetraining.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia;
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import java.net.URISyntaxException;

/**
 * ZONE 안드로이드 앱 화면.
 * 앱에서 '앨범'을 누르면 '내 파일'이 아니라 아이폰처럼 사진 앨범이 바로 열리게 해요.
 * (안드로이드가 주는 사진 선택창이라 사진 권한을 따로 묻지 않아요)
 * patch-android.js 가 android 폴더 안으로 복사해요. 여기를 고치면 patch-android.js 를 다시 실행하세요.
 */
public class MainActivity extends BridgeActivity {

    private ValueCallback<Uri[]> waiting; // 웹 화면이 사진을 기다리는 중
    private ActivityResultLauncher<PickVisualMediaRequest> pickOne;
    private ActivityResultLauncher<PickVisualMediaRequest> pickMany;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        pickOne = registerForActivityResult(new PickVisualMedia(), uri -> finishPick(uri == null ? null : new Uri[] { uri }));
        pickMany = registerForActivityResult(
            new PickMultipleVisualMedia(),
            uris -> finishPick(uris == null || uris.isEmpty() ? null : uris.toArray(new Uri[0]))
        );
        super.onCreate(savedInstanceState);
        darkBars();
        if (bridge == null) return;
        // 휴대폰의 '글자 크기' 설정을 따라 앱 글자만 커지면 한 화면에 맞춘 칸이 넘쳐요 → 아이폰과 똑같은 크기로 (두 손가락 확대는 그대로 돼요)
        bridge.getWebView().getSettings().setTextZoom(100);
        bridge.setWebViewClient(
            new BridgeWebViewClient(bridge) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    return openOther(request.getUrl()) || super.shouldOverrideUrlLoading(view, request);
                }
            }
        );

        bridge
            .getWebView()
            .setWebChromeClient(
                new BridgeWebChromeClient(bridge) {
                    @Override
                    public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, WebChromeClient.FileChooserParams params) {
                        PickVisualMedia.VisualMediaType type = albumType(params);
                        if (type == null) return super.onShowFileChooser(view, callback, params); // 카메라 · 파일은 원래대로
                        finishPick(null);
                        waiting = callback;
                        boolean many = params.getMode() == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE;
                        try {
                            (many ? pickMany : pickOne).launch(new PickVisualMediaRequest.Builder().setMediaType(type).build());
                        } catch (ActivityNotFoundException e) {
                            waiting = null;
                            return super.onShowFileChooser(view, callback, params);
                        }
                        return true;
                    }
                }
            );
    }

    // 카카오톡 공유는 'intent:' 주소로 카톡을 열어요. 앱 화면은 그 주소를 모르니 여기서 열어 줘요 (카카오 '하이브리드 앱 가이드').
    // 이걸 고치면 capacitor.config.json의 이름표 ZoneShell/4와 invite.js talkOk()도 같이 봐요
    private boolean openOther(Uri url) {
        if (!"intent".equals(url.getScheme())) return false;
        try {
            Intent to = Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME);
            // 다른 앱의 '밖에서 열 수 있는' 화면만 (브라우저와 같은 안전 규칙)
            to.addCategory(Intent.CATEGORY_BROWSABLE);
            to.setComponent(null);
            to.setSelector(null);
            try {
                startActivity(to);
            } catch (ActivityNotFoundException e) { // 카톡이 없으면 플레이스토어
                if (to.getPackage() != null) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + to.getPackage())));
            }
        } catch (URISyntaxException | ActivityNotFoundException | SecurityException e) {
            // 열 수 없는 주소는 그냥 지나가요
        }
        return true;
    }

    // 위쪽 시계 줄과 아래쪽 버튼 줄을 앱 배경색으로, 글자는 흰색으로.
    // 안드로이드 15부터는 앱이 화면 끝까지 그려져서, 시계 · 버튼 · 자판에 가리지 않게 그만큼 안쪽으로 띄워요
    private void darkBars() {
        final int bg = 0xFF24262B; // index.html --bg와 같게 (바꾸면 capacitor.config.json의 이름표 ZoneShell 숫자와 index.html bar-old도 같이)
        Window win = getWindow();
        View root = findViewById(android.R.id.content);
        root.setBackgroundColor(bg);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(win, root);
        bars.setAppearanceLightStatusBars(false);
        bars.setAppearanceLightNavigationBars(false);
        if (Build.VERSION.SDK_INT < 35) {
            win.setStatusBarColor(bg);
            win.setNavigationBarColor(bg);
            return;
        }
        win.setNavigationBarContrastEnforced(false);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, in) -> {
            Insets edge = in.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = in.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(edge.left, edge.top, edge.right, Math.max(edge.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });
    }

    // 고른 사진을 웹 화면에 넘겨요 (취소하면 null). 꼭 한 번은 답해야 다음에 다시 고를 수 있어요
    private void finishPick(Uri[] uris) {
        ValueCallback<Uri[]> cb = waiting;
        waiting = null;
        if (cb != null) cb.onReceiveValue(uris);
    }

    // 사진 · 동영상만 받는 칸이면 앨범 종류를, 카메라(capture)나 파일(.heic · .gpx 처럼 확장자가 적힌 칸)이면 null
    private static PickVisualMedia.VisualMediaType albumType(WebChromeClient.FileChooserParams params) {
        if (params.isCaptureEnabled()) return null;
        boolean image = false, video = false;
        String[] accept = params.getAcceptTypes();
        if (accept == null) return null;
        for (String raw : accept) {
            for (String t : raw.split(",")) {
                String type = t.trim();
                if (type.isEmpty()) continue;
                if (type.startsWith("image/")) image = true;
                else if (type.startsWith("video/")) video = true;
                else return null;
            }
        }
        if (image && video) return PickVisualMedia.ImageAndVideo.INSTANCE;
        if (image) return PickVisualMedia.ImageOnly.INSTANCE;
        if (video) return PickVisualMedia.VideoOnly.INSTANCE;
        return null;
    }
}
