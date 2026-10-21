"""
=============================================================================
Park-N-Go — Master Demonstration Seed Data (RCOEM, Katol Road, Nagpur)
=============================================================================
Populates rich, realistic dummy data for seamless judge & audience demonstration:
  - Location: Shri Ramdeobaba College of Engineering and Management (RCOEM), Nagpur
  - Facilities around RCOEM: Campus Front, Gittikhadan, Friends Colony, Sadar, etc.
  - Driver Users & Admin Owner with known credentials (password: 'demo123')
  - Active Parked Vehicles, Pending Approval Requests, Completed History
  - Loyalty Accounts, Tiers, Lifetime Points, and Earn/Redeem Transactions
  - In-App Notifications Feed (Booking, Payment, Waitlist, Loyalty, System)
  - Active Waitlist Queue Entries (M/M/1 queue model)
  - Redis live occupancy cache priming
=============================================================================
"""

import os
import sys
import django
from datetime import datetime, timedelta

# Setup django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from backend.models import (
    Users, ParkingOwner, Parking, Booking,
    LoyaltyAccount, LoyaltyTransaction, Waitlist, InAppNotification
)
from backend.cache_service import set_parking_occupancy, geo_index_parking

def seed():
    print("[Seed] Initializing Master Demonstration Data for RCOEM Nagpur...")

    # 1. Users
    # Admin User (Owner of RCOEM Smart Parking Command Center)
    admin, created = Users.objects.get_or_create(username='admin')
    admin.set_password('admin123')
    admin.is_parking_owner = True
    admin.is_staff = True
    admin.is_superuser = True
    admin.first_name = 'Facility'
    admin.last_name = 'Administrator'
    admin.email = 'admin@parkingo.app'
    admin.contact = '+91 98220 12345'
    admin.save()
    print("  [Users] admin (pw: admin123) -> owner of RCOEM Smart Parking")

    # Demo Driver User (Silver Tier, 480 Loyalty pts, active car MH31AX9090 at Slot A-1)
    demo_driver, created = Users.objects.get_or_create(username='demouser')
    demo_driver.set_password('demo123')
    demo_driver.is_parking_owner = False
    demo_driver.first_name = 'Arjun'
    demo_driver.last_name = 'Verma'
    demo_driver.email = 'arjun.demouser@parkingo.app'
    demo_driver.contact = '+91 98230 54321'
    demo_driver.save()
    print("  [Users] demouser (pw: demo123) -> student/commuter driver")

    # Additional Driver Users for Live Demonstration Scenarios
    drivers_data = [
        ('student_rohit', 'Rohit', 'Deshmukh', 'rohit.rcoem@gmail.com', '+91 98221 44556'),
        ('faculty_sharma', 'Prof. Sunita', 'Sharma', 'sharma.faculty@rknec.edu', '+91 98222 77889'),
        ('priya_nagpur', 'Priya', 'Kulkarni', 'priya.k@outlook.com', '+91 98233 11223'),
        ('vikram_transport', 'Vikram', 'Singh', 'vikram.logi@transfreight.in', '+91 98234 99001'),
    ]
    drivers = [demo_driver]
    for uname, fname, lname, email, phone in drivers_data:
        u, _ = Users.objects.get_or_create(username=uname)
        u.set_password('demo123')
        u.is_parking_owner = False
        u.first_name = fname
        u.last_name = lname
        u.email = email
        u.contact = phone
        u.save()
        drivers.append(u)
    print(f"  [Users] Created {len(drivers)} active driver accounts (all pw: demo123)")

    # 2. Parking Owner & Facilities
    owner, _ = ParkingOwner.objects.get_or_create(
        user=admin,
        defaults={'contact': '+91 98220 12345', 'organization': 'Park-N-Go Smart Mobility - RCOEM Hub'}
    )
    owner.organization = 'Park-N-Go Smart Mobility - RCOEM Hub'
    owner.contact = '+91 98220 12345'
    owner.save()

    # RCOEM Smart Parking Hub (Facility ID: 1) — Katol Road, Gittikhadan, Nagpur
    # RCOEM coordinates: 21.1764 N, 79.0607 E
    p1, _ = Parking.objects.get_or_create(
        id=1,
        defaults={
            'owner': owner,
            'name': 'RCOEM Campus Front Smart Parking',
            'total_slots': 120,
            'address': 'Katol Road, Gittikhadan, Opposite RCOEM Main Gate',
            'city': 'Nagpur',
            'state': 'Maharashtra',
            'pincode': '440013',
            'lat': 21.1768,
            'long': 79.0615,
            'contact': '+91 98220 12345',
            'is_verified': True,
            'is_smart': True,
            'two_wheeler_price': 15.00,
            'four_wheeler_price': 40.00,
            'is_logistic': False,
        }
    )
    p1.name = 'RCOEM Campus Front Smart Parking'
    p1.owner = owner
    p1.address = 'Katol Road, Gittikhadan, Opposite RCOEM Main Gate'
    p1.city = 'Nagpur'
    p1.state = 'Maharashtra'
    p1.pincode = '440013'
    p1.lat = 21.1768
    p1.long = 79.0615
    p1.contact = '+91 98220 12345'
    p1.is_smart = True
    p1.is_verified = True
    p1.total_slots = 120
    p1.two_wheeler_price = 15.00
    p1.four_wheeler_price = 40.00
    p1.is_logistic = False
    p1.save()

    # Prime Redis live occupancy for Facility 1
    set_parking_occupancy(p1.id, car_spots=82, bike_spots=38, total_car=100, total_bike=50)
    geo_index_parking(p1.id, p1.long, p1.lat, p1.name)

    # 7 Additional Smart Parking Facilities clustered around RCOEM Nagpur
    facilities = [
        (2, 'Gittikhadan Square Multi-Level Lot', 'Gittikhadan Chowk, Katol Road', 'Nagpur', 'Maharashtra', '440013', 21.1735, 79.0578, 15.00, 35.00, False, 85, 45, 25),
        (3, 'Friends Colony Commercial Complex Parking', 'Friends Colony Main Road, Near KT Nagar', 'Nagpur', 'Maharashtra', '440013', 21.1795, 79.0650, 10.00, 30.00, False, 95, 60, 30),
        (4, 'Katol Road Metro & Transit Hub Parking', 'Katol Road Flyover Junction, Gorewada Road', 'Nagpur', 'Maharashtra', '440013', 21.1710, 79.0520, 10.00, 30.00, False, 150, 110, 50),
        (5, 'Sadar Bazar Central Shopping Hub Parking', 'Residency Road, Sadar Market', 'Nagpur', 'Maharashtra', '440001', 21.1605, 79.0805, 20.00, 50.00, False, 200, 75, 40),
        (6, 'Dharampeth Traffic Park Smart Lot', 'West High Court Road, Dharampeth', 'Nagpur', 'Maharashtra', '440010', 21.1448, 79.0625, 20.00, 45.00, False, 160, 90, 40),
        (7, 'Sitabuldi Interchange Smart Parking', 'Munje Square, Sitabuldi Metro Station', 'Nagpur', 'Maharashtra', '440012', 21.1440, 79.0840, 15.00, 40.00, False, 250, 140, 60),
        (8, 'Nagpur Inland Logistics Hub & Truck Terminal', 'Wadi Bypass Ring Road Junction, NH-53', 'Nagpur', 'Maharashtra', '440023', 21.1550, 79.0050, 50.00, 150.00, True, 100, 40, 20),
        (9, 'Nagpur Railway Station West Gate Smart Parking', 'Station Road, Opposite Platform 1, Nagpur Junction', 'Nagpur', 'Maharashtra', '440001', 21.1524, 79.0888, 15.00, 35.00, False, 180, 92, 50),
        (10, 'Nagpur Junction East Gate Multi-Level Car Parking', 'Santra Market Road, Railway Station East, Nagpur', 'Nagpur', 'Maharashtra', '440018', 21.1518, 79.0912, 15.00, 40.00, False, 220, 115, 65),
    ]

    for fid, name, addr, city, state, pin, lat, lon, bprice, cprice, is_logi, tot, c_free, b_free in facilities:
        p, _ = Parking.objects.get_or_create(
            id=fid,
            defaults={
                'owner': owner,
                'name': name,
                'total_slots': tot,
                'address': addr,
                'city': city,
                'state': state,
                'pincode': pin,
                'lat': lat,
                'long': lon,
                'contact': '+91 98220 12345',
                'is_verified': True,
                'is_smart': True,
                'two_wheeler_price': bprice,
                'four_wheeler_price': cprice,
                'is_logistic': is_logi,
            }
        )
        p.name = name
        p.owner = owner
        p.address = addr
        p.city = city
        p.state = state
        p.pincode = pin
        p.lat = lat
        p.long = lon
        p.two_wheeler_price = bprice
        p.four_wheeler_price = cprice
        p.total_slots = tot
        p.is_logistic = is_logi
        p.save()

        set_parking_occupancy(p.id, car_spots=c_free, bike_spots=b_free, total_car=tot - 20, total_bike=20)
        geo_index_parking(p.id, p.long, p.lat, p.name)

    print("  [Facilities] 8 Master Smart Parking Facilities in Nagpur configured & indexed in Redis")

    # 3. Bookings for Facility 1 (RCOEM Campus Front Parking)
    Booking.objects.filter(parking=p1).delete()

    # (A) PENDING REQUESTS — for Admin to click "Approve" live during demo!
    pending_records = [
        (drivers[1], 'MH31AB1234', '10:00 AM - 12:00 PM', 'car', 'A-3', 80.00),
        (drivers[2], 'MH31CA5678', '11:30 AM - 02:30 PM', 'car', 'B-2', 120.00),
        (drivers[3], 'MH49MB9999', '01:00 PM - 03:00 PM', 'bike', 'BK-1', 30.00),
    ]
    for u, plate, timing, vtype, slot, amt in pending_records:
        Booking.objects.create(
            user=u,
            parking=p1,
            vehicle_num=plate,
            slot_timing=timing,
            vehicle_type=vtype,
            slot_id=slot,
            amount=amt,
            status='pending',
            is_paid=False,
            is_checked_out=False,
        )
    print("  [Bookings] 3 Pending requests created (Ready for Admin Live Approve)")

    # (B) ACTIVE PARKED VEHICLES — occupied right now with slot IDs
    active_records = [
        (demo_driver, 'MH31AX9090', '09:00 AM - 01:00 PM', 'car', 'A-1', 160.00, '2026-10-21 09:05:00'),
        (drivers[4], 'MH31CD4567', '09:30 AM - 12:30 PM', 'car', 'A-2', 120.00, '2026-10-21 09:32:00'),
        (drivers[1], 'MH40FF2020', '08:45 AM - 11:45 AM', 'car', 'B-1', 120.00, '2026-10-21 08:48:00'),
        (drivers[3], 'MH31ZZ7788', '09:15 AM - 12:15 PM', 'bike', 'BK-2', 45.00, '2026-10-21 09:18:00'),
    ]
    for u, plate, timing, vtype, slot, amt, checkin in active_records:
        Booking.objects.create(
            user=u,
            parking=p1,
            vehicle_num=plate,
            slot_timing=timing,
            vehicle_type=vtype,
            slot_id=slot,
            amount=amt,
            status='active',
            is_paid=True,
            checkin_time=checkin,
            is_checked_out=False,
        )
    print("  [Bookings] 4 Active parked vehicles created (Occupying A-1, A-2, B-1, BK-2)")

    # (C) COMPLETED HISTORY — for revenue, analytics & collaborative filtering
    for i in range(1, 15):
        u = drivers[i % len(drivers)]
        Booking.objects.create(
            user=u,
            parking=p1 if i % 2 == 0 else Parking.objects.get(id=2),
            vehicle_num=f'MH31TR{1000+i}',
            slot_timing='08:00 AM - 10:00 AM',
            vehicle_type='car' if i % 3 != 0 else 'bike',
            slot_id=f'C-{i}',
            amount=80.00 if i % 3 != 0 else 30.00,
            status='completed',
            is_paid=True,
            checkin_time='2026-10-20 08:05:00',
            checkout_time='2026-10-20 10:02:00',
            is_checked_out=True,
        )
    print("  [Bookings] 14 Historical completed bookings created")

    # 4. Loyalty Accounts & Transactions
    demo_loyalty, _ = LoyaltyAccount.objects.get_or_create(user=demo_driver)
    demo_loyalty.points = 480
    demo_loyalty.lifetime_points = 1480
    demo_loyalty.save()

    # Clear old txns and seed fresh
    LoyaltyTransaction.objects.filter(account=demo_loyalty).delete()
    transactions = [
        ('bonus', 100, 'Welcome bonus on signing up with Park-N-Go RCOEM'),
        ('earn', 50, 'Earned from booking at RCOEM Campus Front Parking'),
        ('earn', 150, 'EV Fast Charging and parking combo reward'),
        ('redeem', -40, 'Redeemed discount on booking #BK-RCOEM-8902'),
        ('earn', 220, 'College peak hour green mobility loyalty bonus'),
    ]
    for t_type, pts, desc in transactions:
        LoyaltyTransaction.objects.create(
            account=demo_loyalty,
            transaction_type=t_type,
            points=pts,
            description=desc
        )

    # Admin also gets a loyalty account
    admin_loyalty, _ = LoyaltyAccount.objects.get_or_create(user=admin)
    admin_loyalty.points = 750
    admin_loyalty.lifetime_points = 2400
    admin_loyalty.save()
    print("  [Loyalty] Active loyalty account created for demouser (480 pts, Silver Tier)")

    # 5. In-App Notifications Feed
    InAppNotification.objects.filter(user=demo_driver).delete()
    notifs_data = [
        ('booking', 'Booking Confirmed: Slot A-1', 'Slot A-1 reserved at RCOEM Campus Front Parking. Gate pass QR token is ready.', '/ticket', False),
        ('payment', 'Payment Successful: ₹160.00', 'Payment received via Razorpay (Order #RPAY_RCOEM_8819). Digital invoice generated.', '/pay', False),
        ('loyalty', '+220 Loyalty Points Earned!', 'Congratulations! RCOEM Campus Mobility bonus awarded. Balance: 480 pts (Silver Tier).', '/loyalty', False),
        ('waitlist', 'Waitlist Notification', 'Spot opened up at Gittikhadan Square Lot. Claim in next 10 mins.', '/waitlist', True),
        ('system', 'AI Dynamic Pricing Notice', 'College peak hours (09:00 - 11:30 AM). Katol Road demand factor: 1.25x.', '/forecast', True),
    ]
    for ntype, title, body, link, is_read in notifs_data:
        InAppNotification.objects.create(
            user=demo_driver,
            notif_type=ntype,
            title=title,
            body=body,
            link=link,
            is_read=is_read
        )
    print("  [Notifications] 5 In-App notifications created (Bell Icon is now loaded!)")

    # 6. Active Waitlist Entry
    Waitlist.objects.filter(user=demo_driver).delete()
    Waitlist.objects.create(
        user=demo_driver,
        parking=Parking.objects.get(id=2),
        vehicle_type='car',
        vehicle_num='MH31AX9090',
        queue_position=2,
        status='waiting',
        estimated_wait_minutes=6.5,
    )
    print("  [Waitlist] Active queue position #2 created at Gittikhadan Square")

    print("\n[SUCCESS] Master Demonstration Seed Completed Successfully!")
    print("=" * 68)
    print("  Campus Location:     Shri Ramdeobaba College of Engineering (RCOEM)")
    print("  Admin Credentials:   username: 'admin'     | password: 'admin123'")
    print("  Driver Credentials:  username: 'demouser'  | password: 'demo123'")
    print("  Demo Car Plate:      'MH31AX9090' (Active at Slot A-1, Gate Pass ready)")
    print("  Pending Test Plate:  'MH31AB1234' (Ready for Admin Live Approve)")
    print("=" * 68)

if __name__ == '__main__':
    seed()
