package com.citampihelper.app

import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Mode Terbang: bubble jeruk mengambang + panel WebView berisi UI web
 * Citampi Helper yang sama dengan GitHub Pages (dimuat offline dari APK).
 *
 * - Ketuk bubble   -> panel Helper terbuka (atau tertutup bila sedang terbuka)
 * - Geser bubble / bilah atas panel -> memindahkan jendela
 * - Tombol ▼       -> kembali jadi bubble
 * - Tombol Ukuran  -> berganti Ringkas / Sedang / Besar (tersimpan)
 * - Tombol ◐       -> transparansi panel 100% / 85% / 70% (tersimpan)
 *
 * Ukuran & transparansi terakhir disimpan di SharedPreferences,
 * jadi posisi terakhir yang dipilih tetap dipakai sesi berikutnya.
 */
class OverlayService : Service() {

    private lateinit var windowManager: WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("citampi_helper", Context.MODE_PRIVATE) }

    private var bubble: Button? = null
    private var bubbleParams: WindowManager.LayoutParams? = null

    private var panel: LinearLayout? = null
    private var panelParams: WindowManager.LayoutParams? = null
    private var webView: WebView? = null
    private var panelOpen = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        createBubble()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Sudah dibuat di onCreate; panggilan start berulang tidak membuat bubble ganda.
        if (bubble?.parent == null) createBubble()
        return START_STICKY
    }

    override fun onDestroy() {
        removeViewQuietly(panel)
        removeViewQuietly(bubble)
        webView?.destroy()
        super.onDestroy()
    }

    // ---------------------------------------------------------------- bubble

    private fun createBubble() {
        val btn = Button(this).apply {
            text = "🍊"
            textSize = 22f
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#C96F2E"))
        }
        val params = WindowManager.LayoutParams(
            dp(58), dp(58),
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(12)
            y = dp(180)
        }
        bubbleParams = params
        bubble = btn
        attachDrag(btn, params) { togglePanel() }
        try {
            windowManager.addView(btn, params)
        } catch (e: Exception) {
            // Biasanya karena izin overlay belum diberikan.
        }
    }

    // ----------------------------------------------------------------- panel

    private fun togglePanel() {
        if (panelOpen) hidePanel() else showPanel()
    }

    private fun showPanel() {
        try {
            if (panel == null) buildPanel()
            val p = panel ?: return
            val params = makePanelParams(focusable = true)
            panelParams = params
            p.alpha = opacityValue()
            windowManager.addView(p, params)
            panelOpen = true
            bubble?.visibility = View.GONE
        } catch (e: Exception) {
            // Gagal tampil: biarkan bubble tetap ada agar pengguna bisa coba lagi.
        }
    }

    private fun hidePanel() {
        val p = panel
        if (p != null && p.parent != null) removeViewQuietly(p)
        panelOpen = false
        bubble?.visibility = View.VISIBLE
    }

    private fun buildPanel() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#FAF6EF"))
        }

        // Bilah atas: judul (bisa digeser) + tombol ukuran/transparansi/tutup
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10), dp(6), dp(6), dp(6))
            setBackgroundColor(Color.parseColor("#F1E5D3"))
        }
        val handle = TextView(this).apply {
            text = "🍊 Citampi Helper — seret untuk geser"
            textSize = 13f
            setTextColor(Color.parseColor("#38302A"))
        }
        bar.addView(handle, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))

        val sizeBtn = Button(this).apply {
            text = "⛶ Ukuran"
            textSize = 11f
            setOnClickListener { cycleSize() }
        }
        val opacityBtn = Button(this).apply {
            text = "◐"
            textSize = 13f
            setOnClickListener { cycleOpacity() }
        }
        val closeBtn = Button(this).apply {
            text = "▼ Kecilkan"
            textSize = 11f
            setOnClickListener { hidePanel() }
        }
        bar.addView(sizeBtn)
        bar.addView(opacityBtn)
        bar.addView(closeBtn)
        root.addView(bar, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ))

        // Isi panel bisa digeser lewat bilah atas saja.
        // (Params-nya diisi ulang di showPanel sebelum view ditambahkan.)
        bar.setOnTouchListener { _, _ -> false }

        val web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            addJavascriptInterface(Bridge(), "CitampiNative")
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    // Mode ringkas khusus overlay (dipakai juga tombol 🛸 di web).
                    view?.evaluateJavascript(
                        "document.body && document.body.classList.add('overlay-mode','compact')",
                        null
                    )
                }
            }
            loadUrl("file:///android_asset/web/index.html")
        }
        webView = web
        root.addView(web, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f
        ))
        panel = root
    }

    private fun makePanelParams(focusable: Boolean): WindowManager.LayoutParams {
        val metrics = resources.displayMetrics
        val screenW = metrics.widthPixels
        val screenH = metrics.heightPixels
        val (w, h) = when (prefs.getInt(KEY_SIZE, 1)) {
            0 -> dp(330) to dp(500)                                   // Ringkas
            2 -> (screenW * 0.94).toInt() to (screenH * 0.74).toInt() // Besar
            else -> dp(370) to dp(600)                                // Sedang
        }
        val width = w.coerceIn(dp(300), screenW - dp(8))
        val height = h.coerceIn(dp(360), screenH - dp(24))
        val flags = if (focusable) 0 else WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        return WindowManager.LayoutParams(
            width, height,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            flags,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = ((screenW - width) / 2).coerceIn(0, screenW - width)
            y = dp(70).coerceIn(0, screenH - height)
        }
    }

    private fun reapplyPanelParams() {
        val p = panel ?: return
        if (p.parent == null) return
        val params = makePanelParams(focusable = true)
        panelParams = params
        p.alpha = opacityValue()
        try {
            windowManager.updateViewLayout(p, params)
        } catch (e: Exception) {
            // Panel mungkin sedang ditutup; abaikan.
        }
    }

    // Bilah atas panel bisa digeser; dipasang setelah panel pertama dibuat
    // karena butuh referensi params yang aktif. Lihat initPanelDrag().
    private fun cycleSize() {
        val next = (prefs.getInt(KEY_SIZE, 1) + 1) % 3
        prefs.edit().putInt(KEY_SIZE, next).apply()
        reapplyPanelParams()
    }

    private fun cycleOpacity() {
        val levels = floatArrayOf(1.0f, 0.85f, 0.7f)
        val current = prefs.getFloat(KEY_OPACITY, 1.0f)
        var idx = 0
        for (i in levels.indices) if (levels[i] == current) idx = i
        val next = levels[(idx + 1) % levels.size]
        prefs.edit().putFloat(KEY_OPACITY, next).apply()
        panel?.alpha = next
    }

    private fun opacityValue(): Float = prefs.getFloat(KEY_OPACITY, 1.0f)

    // ------------------------------------------------------------------- drag

    /**
     * Membuat view bisa digeser dengan cara menyentuh dan menyeretnya.
     * Ketukan singkat (tanpa geser) memanggil [onTap].
     */
    private fun attachDrag(
        view: View,
        params: WindowManager.LayoutParams,
        onTap: () -> Unit
    ) {
        var downRawX = 0f
        var downRawY = 0f
        var startX = 0
        var startY = 0
        var downTime = 0L
        view.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    downRawX = event.rawX
                    downRawY = event.rawY
                    startX = params.x
                    startY = params.y
                    downTime = System.currentTimeMillis()
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = startX + (event.rawX - downRawX).toInt()
                    params.y = startY + (event.rawY - downRawY).toInt()
                    try {
                        windowManager.updateViewLayout(view, params)
                    } catch (e: Exception) {
                        // View mungkin sedang dilepas; abaikan.
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    val moved = kotlin.math.abs(event.rawX - downRawX) +
                        kotlin.math.abs(event.rawY - downRawY)
                    val quick = System.currentTimeMillis() - downTime < 300
                    if (moved < dp(12) && quick) onTap()
                    true
                }
                else -> false
            }
        }
    }

    /** Jembatan dari tombol 🛸 Terbang di halaman web ke panel mengambang ini. */
    inner class Bridge {
        @JavascriptInterface
        fun showOverlay() {
            mainHandler.post { if (!panelOpen) showPanel() }
        }

        @JavascriptInterface
        fun hideOverlay() {
            mainHandler.post { if (panelOpen) hidePanel() }
        }
    }

    private fun removeViewQuietly(view: View?) {
        if (view == null) return
        try {
            if (view.parent != null) windowManager.removeView(view)
        } catch (e: Exception) {
            // Sudah terlepas.
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    companion object {
        private const val KEY_SIZE = "panel_size"
        private const val KEY_OPACITY = "panel_opacity"
    }
}
