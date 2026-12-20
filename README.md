# PuneBus AI

Standalone mobile-first Pune bus transit assistant web app styled after the provided reference screenshots and upgraded with AI features.

## Included Screens
- **Home** — Search bar (`कुठे जायचे आहे?`), **Bus Ticket**, **Daily Pass**, **View Ticket**, **View Pass**, **Route Timetable**, **Metro Ticket**, **Near Me** (auto-loads `Satav High School Bus Stop · 231 m`), and **Nearby** live map preview.
- **Ticket Details** — Green header card, live countdown (`04:56`), route & stop selector timeline, perforated notch divider, **By Fare / By Ending stop** toggle, Full/Half steppers, AI daily-pass break-even alert, and simulated QR ticket generation.
- **Daily Pass** — **PMC & PCMC - ₹70.0** & **All Route - ₹150.0**, last 4 digits ID input, amber reminder banner, and simulated pass activation.
- **Buses (Live Map)** — Full-height animated map with route search filter, regular bus pins (`167`, `328`, `98`, `336`, `753F`), green **AC E-Bus** pin (`159`), recenter button, and clickable bus info sheet.
- **Help (AI Chatbot)** — Answers bus numbers, timings, stops, ticket fares, AC E-Bus options, Metro feeders, and pass break-even questions in **English / मराठी / हिंदी**. Includes an optional **Gemini API key** setting (gear icon) to upgrade from the offline Smart Local AI to live Gemini responses.

## Run Locally
Double-click `start-app.bat`, or run:
```powershell
python -m http.server 5173 --directory "D:\sairaj projects\pune-bus-ai"
```
Then open `http://localhost:5173`.

> **Note:** Uses a local demo dataset for Pune bus routes/timings and simulated QR tickets/passes (not connected to live official GPS or payments).
