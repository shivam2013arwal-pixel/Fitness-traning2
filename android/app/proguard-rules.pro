# Preserve Capacitor Bridge, Plugins, and WebView @JavascriptInterface methods under R8 shrinking
-keep class com.getcapacitor.** { *; }
-keep class com.myfitnesstracker.app.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
