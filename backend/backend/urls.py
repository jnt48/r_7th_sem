"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/4.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path
from backend import views
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('get-csrf-token/', views.csrf_token_view, name='get_csrf_token'),
    path('admin/', admin.site.urls),
    path('', views.index),
    path('getCords', views.getCords),
    path('searchParkings', views.searchParkings, name='searchParkings'),
    path('testView', views.testView),
    path('getSampleImages', views.getSampleImages),
    path('getParkings', views.getParkings),
    path('getParking', views.getParking),
    path('ping', views.ping),
    path('createParking', views.createParking),
    path('requestBooking', views.requestBooking),
    path('getBooking', views.get_booking),
    path('modifyBooking', views.modify_booking),
    path('create_parking_spots', views.create_parking_spots),
    path('fetchParkingImage', views.fetch_parking_image),

    path('register', views.register_view),
    path('login', views.login_view),
    path('logout', views.logout_view),
    path('isAuthenticated', views.isAuthenticated),

    # --- AI Engine Endpoints (Layer 4) ---
    path('ai/dynamic-price', views.ai_dynamic_price, name='ai_dynamic_price'),
    path('ai/wait-time', views.ai_wait_time, name='ai_wait_time'),
    path('ai/route', views.ai_indoor_route, name='ai_indoor_route'),

    # --- Loyalty Points ---
    path('loyalty', views.loyalty_info, name='loyalty_info'),
    path('confirmPayment', views.confirm_payment, name='confirm_payment'),

    # --- Waitlist ---
    path('waitlist', views.waitlist_status, name='waitlist_status'),

    # --- JWT Auth ---
    path('auth/login',   views.jwt_login_view,      name='jwt_login'),
    path('auth/refresh', views.jwt_refresh_view,     name='jwt_refresh'),
    path('auth/register-driver', views.register_driver_view, name='register_driver'),

    # --- AI Layer 4: Extra Endpoints ---
    path('ai/fraud-detect',    views.ai_fraud_detect,    name='ai_fraud_detect'),
    path('ai/cluster-users',   views.ai_cluster_users,   name='ai_cluster_users'),
    path('ai/demand-forecast', views.ai_demand_forecast, name='ai_demand_forecast'),
    path('ai/recommend',       views.ai_recommend,       name='ai_recommend'),
    path('ai/anpr',            views.ai_anpr_entry,      name='ai_anpr_entry'),
    path('ai/occupancy-live',  views.ai_occupancy_live,  name='ai_occupancy_live'),
    path('ai/stream/status',   views.ai_stream_status,   name='ai_stream_status'),
    path('ai/stream/feed',     views.ai_stream_feed,     name='ai_stream_feed'),
    path('ai/events',          views.ai_events_list,     name='ai_events_list'),
    path('ai/telemetry',       views.ai_telemetry_list,  name='ai_telemetry_list'),

    # --- Web Push Notifications ---
    path('push/subscribe',      views.push_subscribe,          name='push_subscribe'),
    path('push/send',           views.push_send_view,          name='push_send'),
    path('push/vapid-key',      views.push_vapid_key,          name='push_vapid_key'),

    # --- In-App Notification Feed ---
    path('notifications',            views.notifications_list,       name='notifications_list'),
    path('notifications/mark-read',  views.notifications_mark_read,  name='notifications_mark_read'),

    # --- Razorpay Payment Gateway (Layer 5) ---
    path('payment/create-order',  views.razorpay_create_order,   name='razorpay_create_order'),
    path('payment/verify',        views.razorpay_verify_payment,  name='razorpay_verify_payment'),

    # --- RTSP Vision Stream Control (Layer 1) ---
    path('ai/stream/start',  views.ai_stream_start,  name='ai_stream_start'),
    path('ai/stream/stop',   views.ai_stream_stop,   name='ai_stream_stop'),

] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
