package com.lifeos.health;

import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;

public class PermissionsRationaleActivity extends AppCompatActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        setTitle("LifeOS Health Connect Privacy & Rationale");

        ScrollView scrollView = new ScrollView(this);
        scrollView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        scrollView.setPadding(48, 48, 48, 48);

        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView titleView = new TextView(this);
        titleView.setText("LifeOS Health Data Access Rationale");
        titleView.setTextSize(20);
        titleView.setTypeface(null, android.graphics.Typeface.BOLD);
        titleView.setPadding(0, 0, 0, 24);
        layout.addView(titleView);

        TextView introView = new TextView(this);
        introView.setText("LifeOS integrates with Android Health Connect to read wearable metrics from supported devices (e.g., Fastrack Smart, Google Fit) to provide non-diagnostic longitudinal wellness insights.\n");
        introView.setTextSize(14);
        introView.setPadding(0, 0, 0, 16);
        layout.addView(introView);

        TextView permissionsHeading = new TextView(this);
        permissionsHeading.setText("Requested Permissions & Usage:\n");
        permissionsHeading.setTextSize(16);
        permissionsHeading.setTypeface(null, android.graphics.Typeface.BOLD);
        layout.addView(permissionsHeading);

        String[] permsInfo = {
                "• Daily Steps & Distance (READ_STEPS, READ_DISTANCE):\n  Measures daily physical movement, distance traveled, and active minutes to compute longitudinal activity baselines.",
                "• Heart Rate & Resting Heart Rate (READ_HEART_RATE, READ_RESTING_HEART_RATE):\n  Tracks resting and active pulse readings synced from your smartwatch via Google Fit / Health Connect.",
                "• Active & Total Calories Burned (READ_ACTIVE_CALORIES_BURNED, READ_TOTAL_CALORIES_BURNED):\n  Evaluates daily active and total energy expenditure to assist lifestyle and nutrition tracking.",
                "• Sleep Sessions (READ_SLEEP):\n  Measures nightly rest duration to analyze sleep consistency and recovery trajectories.",
                "• Blood Oxygen Saturation (READ_OXYGEN_SATURATION):\n  Tracks SpO2 readings captured by supported wearables for wellness trend awareness."
        };

        for (String perm : permsInfo) {
            TextView permView = new TextView(this);
            permView.setText(perm + "\n");
            permView.setTextSize(13);
            permView.setPadding(0, 0, 0, 8);
            layout.addView(permView);
        }

        TextView privacyHeading = new TextView(this);
        privacyHeading.setText("Privacy & Clinical Disclaimer:\n");
        privacyHeading.setTextSize(16);
        privacyHeading.setTypeface(null, android.graphics.Typeface.BOLD);
        layout.addView(privacyHeading);

        TextView privacyText = new TextView(this);
        privacyText.setText("LifeOS processes health data strictly for informational wellness analysis. LifeOS does NOT provide medical diagnoses or treatment plans. Your health data is protected, stored securely, and never shared or sold to third parties.\n");
        privacyText.setTextSize(13);
        layout.addView(privacyText);

        Button closeButton = new Button(this);
        closeButton.setText("Close");
        closeButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });
        layout.addView(closeButton);

        scrollView.addView(layout);
        setContentView(scrollView);
    }
}
