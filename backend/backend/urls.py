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
]+ static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
