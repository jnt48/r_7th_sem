from django.db import models
from django.contrib.auth.models import AbstractUser
import uuid


class Users(AbstractUser):
    is_parking_owner = models.BooleanField(default=False)
    contact = models.CharField(max_length=20, default='')


class ParkingOwner(models.Model):
    user = models.ForeignKey('Users', on_delete=models.CASCADE, null=True, blank=True)
    contact = models.CharField(max_length=20)
    organization = models.CharField(max_length=100)


class Parking(models.Model):
    owner = models.ForeignKey(ParkingOwner, on_delete=models.CASCADE)
    name = models.CharField(max_length=100, null=True)
    total_slots = models.PositiveIntegerField(null=True)
    address = models.CharField(max_length=200)
    city = models.CharField(max_length=100)
    state = models.CharField(max_length=100)
    pincode = models.CharField(max_length=10)
    lat = models.FloatField()
    long = models.FloatField()
    contact = models.CharField(max_length=20)
    is_verified = models.BooleanField(default=False)
    is_smart = models.BooleanField(default=False)
    two_wheeler_price = models.DecimalField(max_digits=6, decimal_places=2)
    four_wheeler_price = models.DecimalField(max_digits=6, decimal_places=2)
    image = models.ImageField(upload_to='parking_images/', null=True, blank=True)
    is_logistic = models.BooleanField(default=False)

    def serialize(self):
        return {
            'id': self.id,
            'name': self.name,
            'address': self.address,
            'city': self.city,
            'state': self.state,
            'pincode': self.pincode,
            'lat': self.lat,
            'long': self.long,
            'contact': self.contact,
            'is_verified': self.is_verified,
            'is_smart': self.is_smart,
            'two_wheeler_price': str(self.two_wheeler_price),
            'four_wheeler_price': str(self.four_wheeler_price),
            'image': self.image.url if self.image else None,
            'is_logistic': self.is_logistic,
        }


class Camera(models.Model):
    parking = models.ForeignKey(Parking, on_delete=models.CASCADE)
    camera_num = models.PositiveIntegerField()
    url = models.URLField(max_length=400)
    spots = models.JSONField(null=True)


class Booking(models.Model):
    user = models.ForeignKey(Users, on_delete=models.CASCADE)
    parking = models.ForeignKey(Parking, on_delete=models.CASCADE)
    vehicle_num = models.CharField(max_length=20)
    checkin_time = models.CharField(max_length=50, null=True)
    checkout_time = models.CharField(max_length=50, null=True)
    slot_timing = models.CharField(max_length=100, null=True)
    is_checked_out = models.BooleanField(default=False)
    amount = models.DecimalField(max_digits=6, decimal_places=2, null=True)
    is_paid = models.BooleanField(default=False)
    status = models.CharField(max_length=20, default='pending')
    # New fields from roadmap implementation
    slot_id = models.CharField(max_length=20, null=True, blank=True)   # e.g. "A-4", "BB-2"
    vehicle_type = models.CharField(max_length=10, default='car')      # car / bike

    def serialize(self):
        return {
            'id': self.id,
            'user': self.user.username,
            'parking': self.parking.name,
            'parking_id': self.parking.id,
            'vehicle_num': self.vehicle_num,
            'checkin_time': self.checkin_time,
            'checkout_time': self.checkout_time,
            'slot_timing': self.slot_timing,
            'is_checked_out': self.is_checked_out,
            'amount': str(self.amount) if self.amount else None,
            'is_paid': self.is_paid,
            'status': self.status,
            'slot_id': self.slot_id,
            'vehicle_type': self.vehicle_type,
        }


# ---------------------------------------------------------------------------
# Loyalty Points System
# ---------------------------------------------------------------------------

class LoyaltyAccount(models.Model):
    """One loyalty account per user – stores running points balance."""
    user = models.OneToOneField(Users, on_delete=models.CASCADE, related_name='loyalty')
    points = models.PositiveIntegerField(default=0)
    lifetime_points = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user.username} – {self.points} pts"

    def serialize(self):
        rupee_value = round(self.points * 0.10, 2)
        return {
            'points': self.points,
            'lifetime_points': self.lifetime_points,
            'rupee_value': rupee_value,
            'tier': self._get_tier(),
        }

    def _get_tier(self):
        lp = self.lifetime_points
        if lp >= 5000:
            return {'name': 'Platinum', 'icon': '💎', 'next_at': None}
        elif lp >= 2000:
            return {'name': 'Gold', 'icon': '🥇', 'next_at': 5000}
        elif lp >= 500:
            return {'name': 'Silver', 'icon': '🥈', 'next_at': 2000}
        else:
            return {'name': 'Bronze', 'icon': '🥉', 'next_at': 500}


class LoyaltyTransaction(models.Model):
    """Audit log of every points earn / redeem event."""
    TRANSACTION_TYPES = [
        ('earn', 'Earned'),
        ('redeem', 'Redeemed'),
        ('bonus', 'Bonus'),
        ('expire', 'Expired'),
    ]
    account = models.ForeignKey(LoyaltyAccount, on_delete=models.CASCADE,
                                related_name='transactions')
    booking = models.ForeignKey(Booking, on_delete=models.SET_NULL,
                                null=True, blank=True)
    transaction_type = models.CharField(max_length=10, choices=TRANSACTION_TYPES)
    points = models.IntegerField()          # positive = earn, negative = redeem
    description = models.CharField(max_length=200, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    def serialize(self):
        return {
            'type': self.transaction_type,
            'points': self.points,
            'description': self.description,
            'date': self.created_at.isoformat(),
        }


# ---------------------------------------------------------------------------
# Waitlist System
# ---------------------------------------------------------------------------

class Waitlist(models.Model):
    """Queue entry when a parking lot is full."""
    STATUS_CHOICES = [
        ('waiting', 'Waiting'),
        ('notified', 'Slot Available – Notified'),
        ('converted', 'Converted to Booking'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
    ]
    user = models.ForeignKey(Users, on_delete=models.CASCADE,
                             related_name='waitlist_entries')
    parking = models.ForeignKey(Parking, on_delete=models.CASCADE,
                                related_name='waitlist')
    vehicle_type = models.CharField(max_length=10, default='car')
    vehicle_num = models.CharField(max_length=20, default='')
    queue_position = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='waiting')
    estimated_wait_minutes = models.FloatField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['created_at']

    def serialize(self):
        return {
            'id': self.id,
            'parking': self.parking.name,
            'parking_id': self.parking.id,
            'vehicle_type': self.vehicle_type,
            'vehicle_num': self.vehicle_num,
            'queue_position': self.queue_position,
            'status': self.status,
            'estimated_wait_minutes': self.estimated_wait_minutes,
            'created_at': self.created_at.isoformat(),
        }


# ── Web Push Subscription ───────────────────────────────────────────────────
class PushSubscription(models.Model):
    """Stores a browser Web Push subscription for a user."""
    user      = models.ForeignKey('Users', on_delete=models.CASCADE, related_name='push_subscriptions')
    endpoint  = models.TextField(unique=True)
    auth      = models.TextField()
    p256dh    = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"PushSub({self.user.username}) @ {self.endpoint[:40]}..."


# ── In-App Notification Feed ────────────────────────────────────────────────
class InAppNotification(models.Model):
    """Stores in-app notifications for the notification bell (frontend)."""
    TYPES = [
        ('booking',  'Booking Update'),
        ('payment',  'Payment Confirmed'),
        ('waitlist', 'Waitlist Update'),
        ('loyalty',  'Loyalty Points'),
        ('system',   'System Alert'),
    ]

    user        = models.ForeignKey('Users', on_delete=models.CASCADE, related_name='notifications')
    notif_type  = models.CharField(max_length=20, choices=TYPES, default='system')
    title       = models.CharField(max_length=120)
    body        = models.TextField()
    is_read     = models.BooleanField(default=False)
    link        = models.CharField(max_length=200, blank=True)  # frontend route to open on click
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def serialize(self):
        return {
            'id':         self.id,
            'type':       self.notif_type,
            'title':      self.title,
            'body':       self.body,
            'is_read':    self.is_read,
            'link':       self.link,
            'created_at': self.created_at.isoformat(),
        }