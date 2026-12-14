package com.citampihelper.app

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

/**
 * Halaman utama aplikasi Citampi Helper (APK).
 * Tugasnya hanya: meminta izin overlay, menyalakan/mematikan Mode Terbang,
 * dan membuka game Citampi Stories. Isi helper-nya sendiri (UI web)
 * berjalan di dalam OverlayService.
 */
class MainActivity : Activity() {

    private lateinit var statusText: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val title = TextView(this).apply {
            text = "🍊 Citampi Helper"
            textSize = 24f
            setPadding(0, 0, 0, dp(6))
        }
        val desc = TextView(this).apply {
            text = "Mode Terbang membuat Helper melayang di atas game Citampi Stories, " +
                "sehingga resep & jadwal bisa dicek tanpa keluar game.\n\n" +
                "Cara pakai:\n" +
                "1) Izinkan tampil di atas aplikasi lain\n" +
                "2) Aktifkan Mode Terbang — bubble jeruk akan muncul\n" +
                "3) Buka Citampi Stories, ketuk bubble-nya untuk membuka Helper\n" +
                "4) Geser bubble/panel sesukanya, kecilkan dengan tombol ▼\n\n" +
                "Tip: di beberapa HP (Xiaomi/Oppo/dll.) juga perlu mengizinkan " +
                "\"Tampil di atas aplikasi lain\" + mematikan penghemat baterai untuk app ini " +
                "lewat Pengaturan HP."
            textSize = 15f
            setPadding(0, 0, 0, dp(14))
        }
        statusText = TextView(this).apply {
            textSize = 15f
            setPadding(0, 0, 0, dp(14))
        }

        val permissionBtn = Button(this).apply {
            text = "1) Izinkan tampil di atas aplikasi lain"
            setOnClickListener { requestOverlayPermission() }
        }
        val startBtn = Button(this).apply {
            text = "2) Aktifkan Mode Terbang 🛸"
            setOnClickListener { startFlying() }
        }
        val stopBtn = Button(this).apply {
            text = "Matikan Mode Terbang"
            setOnClickListener {
                stopService(Intent(this@MainActivity, OverlayService::class.java))
                Toast.makeText(this@MainActivity, "Mode Terbang dimatikan", Toast.LENGTH_SHORT).show()
                updateStatus()
            }
        }
        val gameBtn = Button(this).apply {
            text = "Buka Citampi Stories 🎮"
            setOnClickListener { openCitampi() }
        }

        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(24), dp(20), dp(24))
            addView(title)
            addView(desc)
            addView(statusText)
            val margins = dp(8)
            for (b in listOf(permissionBtn, startBtn, stopBtn, gameBtn)) {
                addView(b, LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply { setMargins(0, margins, 0, margins) })
            }
        }
        setContentView(ScrollView(this).apply { addView(column) })
    }

    override fun onResume() {
        super.onResume()
        updateStatus()
    }

    private fun canDrawOverlays(): Boolean = Settings.canDrawOverlays(this)

    private fun updateStatus() {
        if (!::statusText.isInitialized) return
        statusText.text = if (canDrawOverlays()) {
            "✅ Izin tampil di atas aplikasi lain: SUDAH diberikan.\n" +
                "Siap — aktifkan Mode Terbang lalu buka Citampi Stories."
        } else {
            "⚠️ Izin tampil di atas aplikasi lain: BELUM diberikan.\n" +
                "Ketuk tombol 1) di bawah untuk memberikannya."
        }
    }

    private fun requestOverlayPermission() {
        if (canDrawOverlays()) {
            Toast.makeText(this, "Izin sudah diberikan ✅", Toast.LENGTH_SHORT).show()
            return
        }
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:$packageName")
        )
        startActivity(intent)
    }

    private fun startFlying() {
        if (!canDrawOverlays()) {
            Toast.makeText(
                this,
                "Berikan dulu izin tampil di atas aplikasi lain (tombol 1).",
                Toast.LENGTH_LONG
            ).show()
            requestOverlayPermission()
            return
        }
        startService(Intent(this, OverlayService::class.java))
        Toast.makeText(
            this,
            "Mode Terbang aktif 🛸 Bubble jeruk akan muncul. Buka Citampi Stories lalu ketuk bubble-nya.",
            Toast.LENGTH_LONG
        ).show()
    }

    private fun openCitampi() {
        val intent = packageManager.getLaunchIntentForPackage("com.ikanasinproduction.cintadicitampi")
        if (intent != null) {
            startActivity(intent)
        } else {
            Toast.makeText(this, "Citampi Stories tidak ditemukan di HP ini.", Toast.LENGTH_SHORT).show()
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()
}
