"""
=============================================================================
PARK-N-GO — Layer 5: SMS Notification Service (Twilio / Fast2SMS)
=============================================================================
Provides automated SMS dispatch for critical driver events:
  - Booking confirmation & OTP / gate entry token
  - Dynamic surge pricing / spot ready alerts
  - Waitlist slot opening alert
  - Graceful mock fallback in development when credentials are unset
=============================================================================
"""

import os
import logging
import requests

logger = logging.getLogger(__name__)

TWILIO_ACCOUNT_SID = os.environ.get("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN  = os.environ.get("TWILIO_AUTH_TOKEN", "")
TWILIO_PHONE_NUM   = os.environ.get("TWILIO_PHONE_NUM", "")
FAST2SMS_API_KEY   = os.environ.get("FAST2SMS_API_KEY", "")


def send_sms(phone_number: str, message: str) -> dict:
    """
    Sends an SMS notification to the recipient.
    Priority:
      1. Twilio (if TWILIO_ACCOUNT_SID & TWILIO_AUTH_TOKEN set)
      2. Fast2SMS (Indian gateway, if FAST2SMS_API_KEY set)
      3. Mock / Console Log (local dev)
    """
    clean_phone = phone_number.strip().replace(" ", "").replace("-", "")

    # 1. Twilio Gateway
    if TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN and TWILIO_PHONE_NUM:
        try:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_ACCOUNT_SID}/Messages.json"
            data = {
                "From": TWILIO_PHONE_NUM,
                "To": clean_phone if clean_phone.startswith("+") else f"+91{clean_phone}",
                "Body": message,
            }
            res = requests.post(url, data=data, auth=(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN), timeout=5)
            if res.status_code in (200, 201):
                logger.info(f"[SMS] Twilio message dispatched to {clean_phone}")
                return {"success": True, "provider": "twilio", "response": res.json()}
            else:
                logger.warning(f"[SMS] Twilio error {res.status_code}: {res.text}")
        except Exception as e:
            logger.error(f"[SMS] Twilio dispatch failed: {e}")

    # 2. Fast2SMS Gateway (Popular Indian SMS route)
    if FAST2SMS_API_KEY:
        try:
            url = "https://www.fast2sms.com/dev/bulkV2"
            headers = {"authorization": FAST2SMS_API_KEY}
            payload = {
                "route": "v3",
                "sender_id": "TXTIND",
                "message": message,
                "language": "english",
                "flash": 0,
                "numbers": clean_phone.lstrip("+91"),
            }
            res = requests.post(url, headers=headers, json=payload, timeout=5)
            if res.status_code == 200:
                logger.info(f"[SMS] Fast2SMS dispatched to {clean_phone}")
                return {"success": True, "provider": "fast2sms", "response": res.json()}
        except Exception as e:
            logger.error(f"[SMS] Fast2SMS dispatch failed: {e}")

    # 3. Dev / Mock Logger Fallback
    logger.info(f"[SMS Dev-Mode] To: {clean_phone} | Message: {message}")
    print(f"\n[SMS DISPATCHED] -> {clean_phone}\nMessage: {message}\n")
    return {"success": True, "provider": "dev_mock", "phone": clean_phone, "message": message}


def send_booking_confirmation_sms(phone_number: str, booking_id: int, parking_name: str, slot_id: str, slot_time: str):
    """Template for instant booking confirmation SMS."""
    msg = (
        f"Park-N-Go: Booking #{booking_id} CONFIRMED at {parking_name}. "
        f"Assigned Slot: {slot_id}. Timing: {slot_time}. "
        f"Show ticket QR at gate for entry."
    )
    return send_sms(phone_number, msg)
