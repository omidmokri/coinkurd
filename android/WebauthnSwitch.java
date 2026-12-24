// Entekhab for Android · Author: Omid Dabbaghchi Mokri
// Lets the page inside the app use passkeys (fingerprint, face or screen lock).
//
// Android's WebView keeps WebAuthn off until the app asks for it. The usual way is the androidx.webkit library
// (WebSettingsCompat.setWebAuthenticationSupport); this app is built without Gradle or libraries, so it asks the same
// question through the same door: WebView looks these interfaces up by their full name, which is why this one file
// lives in the package org.chromium.support_lib_boundary. Nothing here opens a bridge to the page: the page gets the
// browser's own navigator.credentials, and Android shows its own sheet and checks /.well-known/assetlinks.json.
package org.chromium.support_lib_boundary;

import android.os.Build;
import android.util.Log;
import android.webkit.WebSettings;
import android.webkit.WebView;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.Arrays;

interface WebViewProviderFactoryBoundaryInterface {
    InvocationHandler getWebkitToCompatConverter();
    String[] getSupportedFeatures();
}

interface WebkitToCompatConverterBoundaryInterface {
    InvocationHandler convertSettings(WebSettings settings);
}

interface WebSettingsBoundaryInterface {
    void setWebauthnSupport(int support);
    int getWebauthnSupport();
}

public final class WebauthnSwitch {
    private static final String TAG = "EntekhabPasskey";
    private static final int FOR_APP = 1;      // 0 off · 1 for the app's own site · 2 for browsers

    private WebauthnSwitch() { }

    /** @return true when this phone's WebView has passkeys and they are now on; false leaves everything as it was. */
    public static boolean enable(WebSettings settings) {
        if (Build.VERSION.SDK_INT < 28) return false;
        try {
            ClassLoader glue = (ClassLoader) WebView.class.getMethod("getWebViewClassLoader").invoke(null);
            Method make = Class.forName("org.chromium.support_lib_glue.SupportLibReflectionUtil", false, glue)
                .getDeclaredMethod("createWebViewProviderFactory");
            WebViewProviderFactoryBoundaryInterface f =
                as(WebViewProviderFactoryBoundaryInterface.class, (InvocationHandler) make.invoke(null));
            if (!Arrays.asList(f.getSupportedFeatures()).contains("WEB_AUTHENTICATION")) {
                Log.i(TAG, "this WebView has no passkeys for apps");
                return false;
            }
            WebSettingsBoundaryInterface s = as(WebSettingsBoundaryInterface.class,
                as(WebkitToCompatConverterBoundaryInterface.class, f.getWebkitToCompatConverter()).convertSettings(settings));
            s.setWebauthnSupport(FOR_APP);
            Log.i(TAG, "mode " + s.getWebauthnSupport());
            return s.getWebauthnSupport() == FOR_APP;
        } catch (Throwable t) {                // an older or a different WebView: the app works as before, without passkeys
            Log.i(TAG, "not available: " + t);
            return false;
        }
    }

    private static <T> T as(Class<T> type, InvocationHandler h) {
        return type.cast(Proxy.newProxyInstance(WebauthnSwitch.class.getClassLoader(), new Class<?>[] { type }, h));
    }
}
