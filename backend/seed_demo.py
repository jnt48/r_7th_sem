"""
Demo seed script — populates the database with sample parking + admin user
Run with: venv\Scripts\python.exe seed_demo.py
"""
import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from backend.models import Users, ParkingOwner, Parking

print("Seeding demo data...")

# Create admin/owner user
if not Users.objects.filter(username='admin').exists():
    admin = Users.objects.create_superuser(
        username='admin',
        password='admin123',
        email='admin@parkingo.com',
        first_name='Park',
        last_name='Admin',
        is_parking_owner=True
    )
    print("✅ Created superuser: admin / admin123")
else:
    admin = Users.objects.get(username='admin')
    print("ℹ️  Superuser 'admin' already exists")

# Create a ParkingOwner entry
if not ParkingOwner.objects.filter(user=admin).exists():
    owner = ParkingOwner.objects.create(
        user=admin,
        contact='9876543210',
        organization='Park-N-Go Pvt Ltd'
    )
    print("✅ Created ParkingOwner")
else:
    owner = ParkingOwner.objects.get(user=admin)

# Create sample parkings
demo_parkings = [
    {
        'name': 'Central Square Parking',
        'address': '12, MG Road',
        'city': 'Mumbai',
        'state': 'Maharashtra',
        'pincode': '400001',
        'lat': 19.0760,
        'long': 72.8777,
        'contact': '9876543210',
        'is_smart': False,
        'two_wheeler_price': 20.00,
        'four_wheeler_price': 50.00,
        'total_slots': 50,
    },
    {
        'name': 'Tech Park Basement',
        'address': '45, Andheri East',
        'city': 'Mumbai',
        'state': 'Maharashtra',
        'pincode': '400069',
        'lat': 19.1136,
        'long': 72.8697,
        'contact': '9823456789',
        'is_smart': False,
        'two_wheeler_price': 15.00,
        'four_wheeler_price': 40.00,
        'total_slots': 100,
    },
    {
        'name': 'Station Road Parking',
        'address': '1, CST Road',
        'city': 'Mumbai',
        'state': 'Maharashtra',
        'pincode': '400001',
        'lat': 18.9398,
        'long': 72.8354,
        'contact': '9812345678',
        'is_smart': False,
        'two_wheeler_price': 10.00,
        'four_wheeler_price': 30.00,
        'total_slots': 30,
    },
    {
        'name': 'Lajpat Nagar Parking',
        'address': '5, Ring Road',
        'city': 'New Delhi',
        'state': 'Delhi',
        'pincode': '110024',
        'lat': 28.5665,
        'long': 77.2431,
        'contact': '9911223344',
        'is_smart': False,
        'two_wheeler_price': 10.00,
        'four_wheeler_price': 30.00,
        'total_slots': 60,
    },
    {
        'name': 'Connaught Place Multi-Level',
        'address': '8, CP Inner Circle',
        'city': 'New Delhi',
        'state': 'Delhi',
        'pincode': '110001',
        'lat': 28.6315,
        'long': 77.2167,
        'contact': '9988776655',
        'is_smart': False,
        'two_wheeler_price': 25.00,
        'four_wheeler_price': 60.00,
        'total_slots': 200,
    },
    {
        'name': 'RCOEM Campus Front Parking',
        'address': 'Katol Road, Gittikhadan',
        'city': 'Nagpur',
        'state': 'Maharashtra',
        'pincode': '440013',
        'lat': 21.1764,
        'long': 79.0610,
        'contact': '9112233445',
        'is_smart': True,
        'two_wheeler_price': 10.00,
        'four_wheeler_price': 30.00,
        'total_slots': 150,
    },
    {
        'name': 'Gittikhadan Square Parking',
        'address': 'Near Police Station, Gittikhadan',
        'city': 'Nagpur',
        'state': 'Maharashtra',
        'pincode': '440013',
        'lat': 21.1730,
        'long': 79.0620,
        'contact': '9223344556',
        'is_smart': False,
        'two_wheeler_price': 15.00,
        'four_wheeler_price': 40.00,
        'total_slots': 45,
    },
    {
        'name': 'Sadar Bazar Parking',
        'address': 'Mount Road, Sadar',
        'city': 'Nagpur',
        'state': 'Maharashtra',
        'pincode': '440001',
        'lat': 21.1610,
        'long': 79.0820,
        'contact': '9334455667',
        'is_smart': False,
        'two_wheeler_price': 20.00,
        'four_wheeler_price': 50.00,
        'total_slots': 80,
    },
    {
        'name': 'Sitabuldi Interchange Parking',
        'address': 'Near Metro Station, Sitabuldi',
        'city': 'Nagpur',
        'state': 'Maharashtra',
        'pincode': '440012',
        'lat': 21.1450,
        'long': 79.0850,
        'contact': '9445566778',
        'is_smart': True,
        'two_wheeler_price': 25.00,
        'four_wheeler_price': 60.00,
        'total_slots': 300,
    },
    {
        'name': 'Dharampeth Coffee House Square',
        'address': 'West High Court Road, Dharampeth',
        'city': 'Nagpur',
        'state': 'Maharashtra',
        'pincode': '440010',
        'lat': 21.1390,
        'long': 79.0650,
        'contact': '9556677889',
        'is_smart': False,
        'two_wheeler_price': 20.00,
        'four_wheeler_price': 50.00,
        'total_slots': 60,
    },
    {
        'name': 'VNIT Main Gate Parking',
        'address': 'South Ambazari Road',
        'city': 'Nagpur',
        'state': 'Maharashtra',
        'pincode': '440010',
        'lat': 21.1240,
        'long': 79.0520,
        'contact': '9667788990',
        'is_smart': False,
        'two_wheeler_price': 10.00,
        'four_wheeler_price': 30.00,
        'total_slots': 120,
    }
]

created = 0
for p in demo_parkings:
    if not Parking.objects.filter(name=p['name']).exists():
        Parking.objects.create(owner=owner, **p)
        created += 1

print(f"✅ Created {created} demo parking spots ({Parking.objects.count()} total)")

# Create a regular user for demo
if not Users.objects.filter(username='demouser').exists():
    user = Users.objects.create_user(
        username='demouser',
        password='demo123',
        email='demo@parkingo.com',
        first_name='Demo',
        last_name='User',
    )
    print("✅ Created demo user: demouser / demo123")
else:
    print("ℹ️  Demo user already exists")

print("\n🎉 Demo data seeded successfully!")
print("\n--- LOGIN CREDENTIALS ---")
print("Admin:     admin / admin123  →  http://localhost:5173/admin/login")
print("Demo user: demouser / demo123")
print("Django admin: http://localhost:8000/admin/")
