import json
import threading
import time
import serial
from flask import Flask, render_template, jsonify

app = Flask(__name__)

# Serial port settings
SERIAL_PORT = "COM3"
BAUD_RATE = 115200
LOW_CURRENT_LIMIT = 2.0  # Fan normally draws 2.652 A – 2.952 A

latest_data = {
    "temperature": None,
    "humidity": None,
    "adc": None,
    "voltage": None,
    "current": None,
    "status": "NORMAL"
}

def compute_status(voltage, current):
    if current is None:
        return "NORMAL"
    if current >=2.090 or current < 2.033: 
        return "DANGER"
    if current <=2.063:
        return "NORMAL"
    return "WARNING"

def read_serial_loop():
    while True:
        try:
            with serial.Serial(SERIAL_PORT, BAUD_RATE, timeout=2) as ser:
                print(f"Connected to ESP32 on {SERIAL_PORT}")
                while True:
                    line = ser.readline().decode("utf-8", errors="ignore").strip()
                    if not line.startswith("{"):
                        continue
                    try:
                        data = json.loads(line)
                        for key in ("temperature", "humidity", "adc", "voltage", "current"):
                            if key in data:
                                latest_data[key] = data[key]
                        latest_data["status"] = compute_status(
                            latest_data["voltage"], latest_data["current"]
                        )
                        print(f"Updated: {latest_data}")
                    except json.JSONDecodeError:
                        pass
        except serial.SerialException as e:
            print(f"Waiting for {SERIAL_PORT} ({e}). Close Arduino Serial Monitor if open.")
            time.sleep(3)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/sensor-data", methods=["GET"])
def get_sensor_data():
    return jsonify(latest_data)

if __name__ == "__main__":
    # Start background thread to read USB serial
    threading.Thread(target=read_serial_loop, daemon=True).start()
    # use_reloader=False prevents Flask from opening COM3 twice
    app.run(host="0.0.0.0", port=5000, debug=True, use_reloader=False)

