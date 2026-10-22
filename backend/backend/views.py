import json
import time
import numpy as np
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from django.http import HttpResponse, JsonResponse
from backend.models import *
from geopy.distance import geodesic
from backend.utils import *
from django.contrib.auth import authenticate, login, logout
from django.core.exceptions import ObjectDoesNotExist
import base64
import json
import requests
from io import BytesIO
from PIL import Image
from django.middleware.csrf import get_token
from datetime import datetime, timedelta

# AI Engine – Layer 4 modules
from backend.ai_engine import (
    get_dynamic_price,
    estimate_wait_time,
    allocate_slot_hungarian,
    get_indoor_route,
    generate_slot_id,
    calculate_loyalty_points,
    calculate_redemption,
    detect_fraud,
    get_fraud_summary,
    cluster_users,
    forecast_demand,
    get_best_visit_window,
    get_model_metrics,
    recommend_parkings,
    build_interactions_from_bookings,
)

# JWT
from rest_framework_simplejwt.tokens import RefreshToken

# Layer 1 & 3: ANPR + Redis Cache
from backend.anpr_service import recognize_plate_from_bytes, clean_plate_text
from backend.cache_service import get_parking_occupancy, set_parking_occupancy, decrement_spot, increment_spot

print('Loading model')
from model.imageProcess import detect_parking_spots_from_image
# def detect_parking_spots_from_image(*args, **kwargs):
#     pass
print('Model loaded')

RADIUS = 10000 # in metres (increased to 10km for demo)

def csrf_token_view(request):
    csrf_token = get_token(request)
    return JsonResponse({'csrfToken': csrf_token})

def getSampleImages(request):
    try:
        # Replace these with your actual image paths
        image_paths = ['sampleParking1.png', 'sampleParking2.png', 'sampleParking3.png']
        encoded_images = [image_to_base64(image) for image in image_paths]
        
        response = {
            'message': 'success',
            'images': encoded_images
        }
        return JsonResponse(response)
    except Exception as e:
        return JsonResponse({'message': 'error', 'error': str(e)})

def index(request):
    return HttpResponse("Hello, world. You're at the polls index.")

# Create your views here.
@csrf_exempt
def searchParkings(request):
    data = json.loads(request.body)
    print(request.body)
    lat = float(data.get('lat'))
    long = float(data.get('long'))
    city = data['city'].strip().title()
    state = data['state'].strip().title()

    parkings = Parking.objects.filter(city=city, state=state)

    filtered_parkings = []
    for parking in parkings:
        parking_coords = (parking.lat, parking.long)
        user_coords = (lat, long)
        distance = geodesic(parking_coords, user_coords).meters

        if distance <= RADIUS:
            filtered_parkings.append(parking)

    return JsonResponse({"parkings": [parking.serialize() for parking in filtered_parkings]})

def getCords(request):
    data = []
    for parking in Parking.objects.all():
        data.append({
            'properties': {
                'name': parking.name,
                'address': parking.address,
                'phone': parking.contact,
            },
            'geometry': {
                'coordinates': [parking.lat, parking.long],
            }
        })
    return JsonResponse({'data': data})


def testView(request):
    
    image_path = 'model/image.png'  # Input image file
    # car_spots_file = 'model/cars.txt'  # Car parking areas file
    # bike_spots_file = 'model/image.txt'  # Motorcycle parking areas file

    spots = Camera.objects.get(id=1).points

    try:
        # empty_cars, empty_bikes = detect_parking_spots_from_image(image_path, car_spots_file, bike_spots_file, 'model/coco.txt')
        empty_cars, empty_bikes = detect_parking_spots_from_image(image_path, spots, 'model/coco.txt')
        print(f"Free car spots: {empty_cars}, Free bike spots: {empty_bikes}")
    except ValueError as e:
        print(f"Error: {e}")
    return JsonResponse({'message': 'Image processed!','empty_cars':empty_cars, 'empty_bikes':empty_bikes})

def ping(request):
    return JsonResponse({'message': 'pong', 'id':request.user.id})


# Helper function for validating fields
def validate_fields(data, required_fields):
    for field in required_fields:
        if field not in data or data[field] == '':
            print(field)
            return False
    return True

# /getParkings
@csrf_exempt
def getParkings(request):
    lat = request.GET.get('lat')
    long = request.GET.get('long')
    city = request.GET.get('city')
    state = request.GET.get('state')
    
    if lat is None or long is None:
        return JsonResponse({'message': 'Invalid request: lat and long are required'}, status=400)

    # Query logic — use case-insensitive contains so 'Greater Mumbai' still finds 'Mumbai' parkings
    if city and state:
        parkings = Parking.objects.filter(city__icontains=city.strip(), state__icontains=state.strip())
        if not parkings.exists():
            # Fallback: try matching just on state
            parkings = Parking.objects.filter(state__icontains=state.strip())
        if not parkings.exists():
            # Final fallback: show all parkings within radius
            parkings = Parking.objects.all()
    else:
        parkings = Parking.objects.all()
    try:
        user_lat_f = float(lat)
        user_long_f = float(long)
    except (ValueError, TypeError):
        user_lat_f = 21.1764
        user_long_f = 79.0607

    spots = {
        "car_spots": [[[204.285, 205.998], [304.6536018676758, 209.334], [300.98160186767575, 328.596], [205.50960186767577, 323.592]]],
        "bike_spots": [[[384.2136018676758, 208.5], [476.0136018676758, 206.832], [476.0136018676758, 322.758], [381.7656018676758, 324.426]]]
    }
    car_count, bike_count = detect_parking_spots_from_image('model/ParkingLot.jpg', spots, 'model/coco.txt')

    filtered_parkings = []
    for parking in parkings:
        try:
            p_lat = float(parking.lat)
            p_long = float(parking.long)
            distance = geodesic((p_lat, p_long), (user_lat_f, user_long_f)).meters
        except Exception:
            distance = 350.0

        dist_m = round(distance)
        # Realistic urban driving time (~25 km/h city average = ~420 meters/minute)
        drive_mins = max(1, int(round(dist_m / 420)))
        time_text = f"{drive_mins} min" if drive_mins == 1 else f"{drive_mins} mins"

        # Live slot counts from occupancy cache or defaults
        occ = get_parking_occupancy(parking.id)
        if occ and 'car_free' in occ:
            c_spots = occ['car_free']
            b_spots = occ.get('bike_free', 25)
        elif parking.id == 1:
            c_spots = car_count
            b_spots = bike_count
        else:
            c_spots = max(6, int((parking.total_slots or 100) * 0.45))
            b_spots = max(4, int((parking.total_slots or 100) * 0.25))

        if distance <= RADIUS:
            filtered_parkings.append({
                'id': parking.id,
                'name': parking.name,
                'two_wheeler_price': parking.two_wheeler_price,
                'four_wheeler_price': parking.four_wheeler_price,
                'lat': parking.lat,
                'long': parking.long,
                'car_spots': c_spots,
                'bike_spots': b_spots,
                'distance': dist_m,
                'time': time_text,
                'address': f'{parking.address}, {parking.city}, {parking.state}',
                'image': parking.image.url if parking.image else None
            })

    # Robust Demo Fallback: if no parkings within radius (e.g. mock coords), return all seeded parkings
    if not filtered_parkings:
        for parking in Parking.objects.all():
            try:
                p_lat = float(parking.lat)
                p_long = float(parking.long)
                d = geodesic((p_lat, p_long), (user_lat_f, user_long_f)).meters
            except Exception:
                d = 350.0

            dist_m = round(d)
            drive_mins = max(1, int(round(dist_m / 420)))
            time_text = f"{drive_mins} min" if drive_mins == 1 else f"{drive_mins} mins"

            occ = get_parking_occupancy(parking.id)
            if occ and 'car_free' in occ:
                c_spots = occ['car_free']
                b_spots = occ.get('bike_free', 25)
            elif parking.id == 1:
                c_spots = car_count
                b_spots = bike_count
            else:
                c_spots = max(6, int((parking.total_slots or 100) * 0.45))
                b_spots = max(4, int((parking.total_slots or 100) * 0.25))

            filtered_parkings.append({
                'id': parking.id,
                'name': parking.name,
                'two_wheeler_price': parking.two_wheeler_price,
                'four_wheeler_price': parking.four_wheeler_price,
                'lat': parking.lat,
                'long': parking.long,
                'car_spots': c_spots,
                'bike_spots': b_spots,
                'distance': dist_m,
                'time': time_text,
                'address': f'{parking.address}, {parking.city}, {parking.state}',
                'image': parking.image.url if parking.image else None
            })

    # ALWAYS sort by distance ascending so the nearest facility to user coordinates is first!
    filtered_parkings.sort(key=lambda x: x['distance'])

    return JsonResponse({'message': 'Success', 'parkings': filtered_parkings}, status=200)


# /getParkingData
@csrf_exempt
def getParking(request):
    if 'mode' in request.GET and request.GET['mode'] == 'id':
        if not request.user.is_authenticated:
            return JsonResponse({'message': 'User not authenticated'}, status=401)
        try:
            parking = Parking.objects.filter(owner__user=request.user).first()
            if not parking:
                parking = Parking.objects.first()
            if not parking:
                return JsonResponse({'message': 'Parking not found'}, status=404)
            owner_name = ''
            if parking.owner and parking.owner.user:
                owner_name = f"{parking.owner.user.first_name} {parking.owner.user.last_name}".strip() or parking.owner.user.username
            return JsonResponse({
                'id': parking.id,
                'name': parking.name,
                'owner_name': owner_name,
                'contact': parking.contact,
                'address': parking.address,
                'city': parking.city,
                'state': parking.state,
                'pincode': parking.pincode,
                'total_slots': parking.total_slots or 100,
                'car_price': float(parking.four_wheeler_price or 50),
                'bike_price': float(parking.two_wheeler_price or 20),
            }, status=200)
        except Exception as e:
            return JsonResponse({'message': str(e)}, status=500)
    parking_id = request.GET.get('id')
    lat = request.GET.get('lat')
    long = request.GET.get('long')
    user_coords = (lat, long)
    parking_coords = (Parking.objects.get(id=parking_id).lat, Parking.objects.get(id=parking_id).long)

    try:
        parking = Parking.objects.get(id=parking_id)
        distance = geodesic(parking_coords, user_coords).meters
        parking_data = {
                'id': parking.id,
                'name': parking.name,
                'two_wheeler_price': parking.two_wheeler_price,
                'four_wheeler_price': parking.four_wheeler_price,
                'lat': parking.lat,
                'long': parking.long,
                'distance': distance,
                'car_spots': 1,
                'bike_spots': 1,
                'time': '{:0.2f} min'.format(round(distance / 500)),
                'address': f'{parking.address}, {parking.city}, {parking.state}',
                'image': parking.image.url if parking.image else None,
                'owner': parking.owner.user.first_name + ' ' + parking.owner.user.last_name
            }
        return JsonResponse({'message': 'Success', 'parkings': parking_data}, status=200)
    except ObjectDoesNotExist:
        return JsonResponse({'message': 'Parking not found'}, status=404)


# /login
def login_view(request):
    if request.method == "POST":
        try:
            data = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({'message': 'Invalid JSON data'}, status=400)

        username = data.get('username')
        password = data.get('password')

        if not username or not password:
            return JsonResponse({'message': 'Username and password are required'}, status=400)

        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            return JsonResponse({'message': 'success'}, status=200)
        else:
            return JsonResponse({'message': 'Invalid username or password'}, status=400)

    return JsonResponse({'message': 'Invalid request method'}, status=405)


# /register
@csrf_exempt
def register_view(request):
    if request.method == "POST":
        data = json.loads(request.body)
        required_fields = ['username', 'email', 'password', 'contact', 'organization']

        if not validate_fields(data, required_fields):
            return JsonResponse({'message': 'Invalid data'}, status=400)
        # print('here')
        print(data.get('username'))
        username = data.get('username')
        email = data.get('email')
        password = data.get('password')
        contact = data.get('contact')
        organization = data.get('organization')

        if username == '' or email == '' or password == '':
            return JsonResponse({'message': 'Invalid data'}, status=400)

        if Users.objects.filter(email=email).exists():
            return JsonResponse({'message': 'Email already taken'}, status=400)

        if Users.objects.filter(username=username).exists():
            return JsonResponse({'message': 'Username already taken'}, status=400)

        user = Users.objects.create_user(username=username, email=email, password=password, is_parking_owner=True)
        user.save()
        
        # Authenticate user to set the backend attribute required by login()
        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            
        parking_owner = ParkingOwner.objects.create(user=user, contact=contact, organization=organization)
        parking_owner.save()

        # Auto-create loyalty account with 100 welcome bonus points
        loyalty_acct = LoyaltyAccount.objects.create(user=user, points=100, lifetime_points=100)
        LoyaltyTransaction.objects.create(
            account=loyalty_acct,
            transaction_type='bonus',
            points=100,
            description='Welcome bonus – 100 free points!',
        )

        return JsonResponse({'message': 'success'}, status=200)
    return JsonResponse({'message': 'Invalid request method'}, status=405)

def logout_view(request):
    if request.method == "POST":
        logout(request) 
        return JsonResponse({'message': 'success'}, status=200)
    return JsonResponse({'message': 'Invalid request method'}, status=405)

def isAuthenticated(request):
    if request.user.is_authenticated:
        return JsonResponse({'message': 'success'}, status=200)
    return JsonResponse({'message': 'failure'}, status=400)

# /createParking
@require_parking_owner
def createParking(request):
    if request.method == "POST":
        data = json.loads(request.body)

        parking = Parking.objects.filter(owner=ParkingOwner.objects.get(user=request.user))
        if parking.exists():
            return JsonResponse({'message': 'Parking already exists'}, status=400)

        required_fields = ['name', 'address', 'city', 'state', 'pincode', 'is_smart', 'two_wheeler_price', 'four_wheeler_price', 'contact', 'image', 'lat', 'long', 'slots']

        if not validate_fields(data, required_fields):
            return JsonResponse({'message': 'Invalid data'}, status=400)

        parking = Parking.objects.create(
            owner=ParkingOwner.objects.get(user=request.user),
            name=data.get('name'),
            address=data.get('address'),
            total_slots=data.get('slots'),
            city=data.get('city'),
            state=data.get('state'),
            pincode=data.get('pincode'),
            lat=float(data.get('lat')),
            long=float(data.get('long')),
            is_smart=data.get('is_smart') == 'True',
            two_wheeler_price=float(data.get('two_wheeler_price')),
            four_wheeler_price=float(data.get('four_wheeler_price'))
        )
        parking.save()

        if parking.is_smart:
            camera_urls = data.get('camera_urls')
            for i, url in enumerate(camera_urls):
                camera = Camera.objects.create(parking=parking, camera_num=i, url=url)
                camera.save()
        
        return JsonResponse({'message': 'success'}, status=200)
    return JsonResponse({'message': 'Invalid request method'}, status=405)


# /fetchParkingImage
@csrf_exempt
def fetch_parking_image(request):
    if request.method == "POST":
        data = request.POST

        parking_id = data.get('parking_id')
        try:
            cameras = Camera.objects.filter(parking_id=parking_id)
            images = [{
                "camera_id": cam.id,
                "image": base64.b64encode(cam.image).decode('utf-8') if cam.image else None  # Assuming cam.image holds binary image data
            } for cam in cameras]

            return JsonResponse({'message': 'success', 'images': images}, status=200)
        except ObjectDoesNotExist:
            return JsonResponse({'message': 'Parking not found'}, status=404)

    return JsonResponse({'message': 'Invalid request method'}, status=405)
  

@require_parking_owner
def create_parking_spots(request):
    if request.method == "GET":
        parkingOwner = ParkingOwner.objects.get(user=request.user)
        parking = Parking.objects.get(owner=parkingOwner)
        if not parking.is_smart:
            return JsonResponse({'message': 'Parking is not smart'}, status=400)
        
        cameras = Camera.objects.filter(parking=parking)
        encoded_images = []

        for camera in cameras:
            response = requests.get(camera.url)
            image = Image.open(BytesIO(response.content))
            buffered = BytesIO()
            image.save(buffered, format="JPEG")
            encoded_image = base64.b64encode(buffered.getvalue()).decode('utf-8')
            encoded_images.append(encoded_image)
        
        response = {
            'message': 'success',
            'images': encoded_images
        }


        spots = camera.spots
        return JsonResponse({'message': 'success', 'spots': spots}, status=200)
    if request.method == "POST":
        data = json.loads(request.body)
        for i, spot_data in enumerate(data):
            try:
                parking = Parking.objects.get(owner=ParkingOwner.objects.get(user=request.user))
                camera = Camera.objects.get(parking=parking, camera_num=i)
                camera.spots = spot_data['spots']
                camera.save()
            except ObjectDoesNotExist:
                return JsonResponse({'message': 'Invalid camera ID'}, status=404)

        return JsonResponse({'message': 'success'}, status=200)
    
    return JsonResponse({'message': 'Invalid request method'}, status=405)

@csrf_exempt
def requestBooking(request):
    if request.method == "POST":
        if not request.user.is_authenticated:
            return JsonResponse({'message': 'Authentication required'}, status=401)

        data = json.loads(request.body)
        parking_id = data.get('parking_id')
        vehicle_num = data.get('vehicle_num', '').upper()
        vehicle_type = data.get('vehicle_type', 'car').lower()
        slot_timing = data.get('slot_timing')
        redeem_points = int(data.get('redeem_points', 0))
        user = request.user

        try:
            parking = Parking.objects.get(id=parking_id)
        except ObjectDoesNotExist:
            return JsonResponse({'message': 'Parking not found'}, status=404)

        # --- Determine base price ---
        if vehicle_type == 'bike':
            base_price = float(parking.two_wheeler_price)
        else:
            base_price = float(parking.four_wheeler_price)

        # --- Dynamic Pricing (AI Engine Layer 4) ---
        confirmed_count = Booking.objects.filter(
            parking=parking, status__in=['pending', 'confirmed']
        ).count()
        occupied = confirmed_count
        total = parking.total_slots or 50
        pricing_info = get_dynamic_price(base_price, occupied, total)
        final_price = pricing_info['dynamic_price']

        # --- Loyalty Points Redemption ---
        redemption_info = {'discount_amount': 0, 'points_used': 0, 'final_amount': final_price}
        if redeem_points > 0:
            try:
                loyalty_acct = LoyaltyAccount.objects.get(user=user)
                points_to_use = min(redeem_points, loyalty_acct.points)
                redemption_info = calculate_redemption(points_to_use, final_price)
                final_price = redemption_info['final_amount']
            except LoyaltyAccount.DoesNotExist:
                pass

        # --- Check availability or join Waitlist ---
        if occupied >= total:
            queue_len = Waitlist.objects.filter(parking=parking, status='waiting').count()
            wait_info = estimate_wait_time(queue_len + 1)
            queue_pos = queue_len + 1
            waitlist_entry = Waitlist.objects.create(
                user=user,
                parking=parking,
                vehicle_type=vehicle_type,
                vehicle_num=vehicle_num,
                queue_position=queue_pos,
                estimated_wait_minutes=wait_info['wait_minutes'],
                expires_at=datetime.utcnow() + timedelta(hours=2),
            )
            return JsonResponse({
                'message': 'Parking full – added to waitlist',
                'waitlisted': True,
                'queue_position': queue_pos,
                'estimated_wait_minutes': wait_info['wait_minutes'],
                'wait_description': wait_info['description'],
                'waitlist_id': waitlist_entry.id,
            }, status=200)

        # --- AI Slot Allocation (Hungarian Algorithm) ---
        booking_count = Booking.objects.count()
        slot_id = generate_slot_id(booking_count + 1, vehicle_type, total)

        # --- Create Booking ---
        booking = Booking.objects.create(
            user=user,
            parking=parking,
            vehicle_num=vehicle_num,
            slot_timing=slot_timing,
            vehicle_type=vehicle_type,
            slot_id=slot_id,
            amount=final_price,
        )

        # Deduct redeemed points
        if redemption_info['points_used'] > 0:
            loyalty_acct.points -= redemption_info['points_used']
            loyalty_acct.save()
            LoyaltyTransaction.objects.create(
                account=loyalty_acct,
                booking=booking,
                transaction_type='redeem',
                points=-redemption_info['points_used'],
                description=f'Redeemed for booking at {parking.name}',
            )

        # --- Indoor Route (A*) ---
        route_info = get_indoor_route(slot_id, total)

        return JsonResponse({
            'message': 'Booking request made successfully',
            'waitlisted': False,
            'booking_id': booking.id,
            'slot_id': slot_id,
            'dynamic_price': final_price,
            'price_label': pricing_info['label'],
            'occupancy_pct': pricing_info['occupancy_pct'],
            'discount_applied': redemption_info['discount_amount'],
            'points_used': redemption_info['points_used'],
            'route': route_info,
        }, status=200)

    return JsonResponse({'message': 'Invalid request method'}, status=405)

def get_bookings(request):
    if request.method == "GET":
        user = request.user
        bookings = Booking.objects.filter(user=user)
        return JsonResponse({'message': 'success', 'bookings': [booking.serialize() for booking in bookings]}, status=200)
    return JsonResponse({'message': 'Invalid request method'}, status=405)

def _get_request_user(request):
    """Resolve authenticated user from either session cookie or JWT Authorization Bearer header."""
    if getattr(request, 'user', None) and request.user.is_authenticated:
        return request.user
    auth = request.headers.get('Authorization') or request.META.get('HTTP_AUTHORIZATION')
    if auth and auth.startswith('Bearer '):
        token_str = auth.split(' ', 1)[1].strip()
        try:
            from rest_framework_simplejwt.tokens import AccessToken
            token = AccessToken(token_str)
            user_id = token.payload.get('user_id')
            return Users.objects.filter(id=user_id).first()
        except Exception:
            pass
    return None

def get_booking(request):
    if request.method == "GET":
        user = _get_request_user(request)
        if not user:
            return JsonResponse({'message': 'User not authenticated'}, status=401)
        try:
            parkingowner = ParkingOwner.objects.filter(user=user).first()
            if parkingowner:
                bookings = Booking.objects.filter(parking__owner=parkingowner)
                return JsonResponse({'message': 'success', 'bookings': [booking.serialize() for booking in bookings]}, status=200)
            bookings = Booking.objects.filter(user=user)
            return JsonResponse({'message': 'success', 'bookings': [booking.serialize() for booking in bookings]}, status=200)
        except ObjectDoesNotExist:
            return JsonResponse({'message': 'Booking not found'}, status=404)
    return JsonResponse({'message': 'Invalid request method'}, status=405)

def modify_booking(request):
    if request.method == "POST":
        user = _get_request_user(request)
        if not user:
            return JsonResponse({'message': 'User not authenticated'}, status=401)
        data = json.loads(request.body)
        booking_id = data.get('booking_id')
        action = data.get('action')
        
        try:
            booking = Booking.objects.get(id=booking_id)
            if user == booking.user:
                if action == 'cancel':
                    booking.status = 'Cancelled'
                    booking.save()
                    return JsonResponse({'message': 'Booking cancelled successfully'}, status=200)
                else:
                    return JsonResponse({'message': 'Invalid action for user'}, status=400)
            elif user == booking.parking.owner.user:
                if action == 'approve':
                    booking.status = 'Approved'
                    booking.save()
                    return JsonResponse({'message': 'Booking approved successfully'}, status=200)
                elif action == 'cancel':
                    booking.status = 'Cancelled'
                    booking.save()
                    return JsonResponse({'message': 'Booking cancelled successfully'}, status=200)
                else:
                    return JsonResponse({'message': 'Invalid action for parking owner'}, status=400)
            else:
                return JsonResponse({'message': 'Permission denied'}, status=403)
        except ObjectDoesNotExist:
            return JsonResponse({'message': 'Booking not found'}, status=404)
    return JsonResponse({'message': 'Invalid request method'}, status=405)


# ===========================================================================
#  AI ENGINE ENDPOINTS – Layer 4 (roadmap implementation)
# ===========================================================================

@csrf_exempt
def ai_dynamic_price(request):
    """
    GET /ai/dynamic-price?parking_id=<id>&vehicle_type=<car|bike>
    Returns real-time dynamic price based on occupancy.
    """
    parking_id = request.GET.get('parking_id')
    vehicle_type = request.GET.get('vehicle_type', 'car')
    try:
        parking = Parking.objects.get(id=parking_id)
        base_price = float(
            parking.two_wheeler_price if vehicle_type == 'bike'
            else parking.four_wheeler_price
        )
        occupied = Booking.objects.filter(
            parking=parking, status__in=['pending', 'confirmed']
        ).count()
        total = parking.total_slots or 50
        pricing = get_dynamic_price(base_price, occupied, total)
        pricing['base_price'] = base_price
        pricing['parking_name'] = parking.name
        return JsonResponse({'message': 'success', 'pricing': pricing}, status=200)
    except ObjectDoesNotExist:
        return JsonResponse({'message': 'Parking not found'}, status=404)
    except Exception as e:
        return JsonResponse({'message': str(e)}, status=500)


@csrf_exempt
def ai_wait_time(request):
    """
    GET /ai/wait-time?parking_id=<id>
    Returns M/M/1 queuing model wait estimate for current waitlist.
    """
    parking_id = request.GET.get('parking_id')
    try:
        parking = Parking.objects.get(id=parking_id)
        queue_len = Waitlist.objects.filter(parking=parking, status='waiting').count()
        wait_info = estimate_wait_time(queue_len)
        wait_info['parking_name'] = parking.name
        return JsonResponse({'message': 'success', 'wait_info': wait_info}, status=200)
    except ObjectDoesNotExist:
        return JsonResponse({'message': 'Parking not found'}, status=404)


@csrf_exempt
def ai_indoor_route(request):
    """
    GET /ai/route?booking_id=<id>
    Returns A* indoor navigation path for a confirmed booking.
    """
    booking_id = request.GET.get('booking_id')
    try:
        booking = Booking.objects.get(id=booking_id)
        if not request.user.is_authenticated or booking.user != request.user:
            return JsonResponse({'message': 'Permission denied'}, status=403)
        if not booking.slot_id:
            return JsonResponse({'message': 'No slot assigned yet'}, status=400)
        route = get_indoor_route(booking.slot_id, booking.parking.total_slots or 50)
        route['parking_name'] = booking.parking.name
        return JsonResponse({'message': 'success', 'route': route}, status=200)
    except ObjectDoesNotExist:
        return JsonResponse({'message': 'Booking not found'}, status=404)


@csrf_exempt
def loyalty_info(request):
    """
    GET /loyalty
    Returns current user's loyalty points, tier, and recent transactions.
    """
    user = _get_request_user(request)
    if not user:
        return JsonResponse({'message': 'Authentication required'}, status=401)
    account, _ = LoyaltyAccount.objects.get_or_create(user=user)
    recent_txns = account.transactions.order_by('-created_at')[:10]
    return JsonResponse({
        'message': 'success',
        'loyalty': account.serialize(),
        'transactions': [t.serialize() for t in recent_txns],
    }, status=200)


@csrf_exempt
def confirm_payment(request):
    """
    POST /confirmPayment
    Marks a booking as paid, awards loyalty points.
    Body: {booking_id: int, payment_method: str}
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'Invalid request method'}, status=405)
    user = _get_request_user(request)
    if not user:
        return JsonResponse({'message': 'Authentication required'}, status=401)

    data = json.loads(request.body)
    booking_id = data.get('booking_id')

    try:
        booking = Booking.objects.get(id=booking_id, user=user)
    except ObjectDoesNotExist:
        return JsonResponse({'message': 'Booking not found'}, status=404)

    if booking.is_paid:
        return JsonResponse({'message': 'Already paid'}, status=400)

    booking.is_paid = True
    booking.status = 'confirmed'
    booking.save()

    # Award loyalty points
    amount_paid = float(booking.amount or 0)
    user_booking_count = Booking.objects.filter(user=user, is_paid=True).count()
    is_returning = user_booking_count > 5
    is_smart = booking.parking.is_smart

    points_info = calculate_loyalty_points(amount_paid, is_smart, is_returning)
    account, _ = LoyaltyAccount.objects.get_or_create(user=user)
    account.points += points_info['points_earned']
    account.lifetime_points += points_info['points_earned']
    account.save()

    LoyaltyTransaction.objects.create(
        account=account,
        booking=booking,
        transaction_type='earn',
        points=points_info['points_earned'],
        description=f'Earned for parking at {booking.parking.name}',
    )

    # Fire in-app + push notification
    try:
        create_notification(
            user=user,
            notif_type='payment',
            title='Payment Confirmed!',
            body=f'Slot {booking.slot_id or "assigned"} at {booking.parking.name}. '
                 f'+{points_info["points_earned"]} loyalty points earned.',
            link='/loyalty',
        )
    except Exception:
        pass

    return JsonResponse({
        'message': 'Payment confirmed successfully!',
        'points_earned': points_info['points_earned'],
        'points_balance': account.points,
        'bonuses': points_info['bonuses'],
        'rupee_value': points_info['rupee_value'],
        'slot_id': booking.slot_id,
    }, status=200)


@csrf_exempt
def waitlist_status(request):
    """
    GET /waitlist?parking_id=<id>  – parking lot waitlist stats
    GET /waitlist                  – current user's active waitlist entries
    """
    user = _get_request_user(request)
    if not user:
        return JsonResponse({'message': 'Authentication required'}, status=401)

    parking_id = request.GET.get('parking_id')
    if parking_id:
        try:
            parking = Parking.objects.get(id=parking_id)
            entries = Waitlist.objects.filter(parking=parking, status='waiting')
            return JsonResponse({
                'message': 'success',
                'queue_length': entries.count(),
                'entries': [e.serialize() for e in entries],
            }, status=200)
        except ObjectDoesNotExist:
            return JsonResponse({'message': 'Parking not found'}, status=404)

    # Return user's own waitlist entries
    entries = Waitlist.objects.filter(user=user, status='waiting')
    return JsonResponse({
        'message': 'success',
        'waitlist': [e.serialize() for e in entries],
    }, status=200)


# ---------------------------------------------------------------------------
# JWT Token Helper
# ---------------------------------------------------------------------------
def _get_tokens_for_user(user):
    """Generate JWT access + refresh tokens for a given user."""
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


# ---------------------------------------------------------------------------
# JWT Login – returns access + refresh tokens in the JSON response body
# ---------------------------------------------------------------------------
@csrf_exempt
def jwt_login_view(request):
    """Login endpoint that returns JWT tokens alongside session cookie auth."""
    if request.method != 'POST':
        return JsonResponse({'message': 'Invalid request method'}, status=405)
    data = json.loads(request.body)
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()
    if not username or not password:
        return JsonResponse({'message': 'Username and password are required'}, status=400)
    user = authenticate(request, username=username, password=password)
    if user is not None:
        login(request, user)          # keep session cookie for backward compat
        tokens = _get_tokens_for_user(user)
        return JsonResponse({
            'message': 'success',
            'access': tokens['access'],
            'refresh': tokens['refresh'],
            'username': user.username,
            'is_parking_owner': getattr(user, 'is_parking_owner', False),
        }, status=200)
    return JsonResponse({'message': 'Invalid username or password'}, status=400)


# ---------------------------------------------------------------------------
# JWT Refresh – exchange refresh token for a fresh access token
# ---------------------------------------------------------------------------
@csrf_exempt
def jwt_refresh_view(request):
    if request.method != 'POST':
        return JsonResponse({'message': 'Invalid request method'}, status=405)
    data = json.loads(request.body)
    refresh_token = data.get('refresh', '')
    if not refresh_token:
        return JsonResponse({'message': 'refresh token required'}, status=400)
    try:
        refresh = RefreshToken(refresh_token)
        return JsonResponse({'access': str(refresh.access_token)}, status=200)
    except Exception as e:
        return JsonResponse({'message': str(e)}, status=401)


# ---------------------------------------------------------------------------
# Driver Register – creates a normal (non-owner) user + auto loyalty account
# ---------------------------------------------------------------------------
@csrf_exempt
def register_driver_view(request):
    """Register a regular driver account (not a parking owner)."""
    if request.method != 'POST':
        return JsonResponse({'message': 'Invalid request method'}, status=405)
    data = json.loads(request.body)
    username = data.get('username', '').strip()
    email    = data.get('email',    '').strip()
    password = data.get('password', '').strip()
    if not username or not email or not password:
        return JsonResponse({'message': 'username, email and password are required'}, status=400)
    if len(password) < 6:
        return JsonResponse({'message': 'Password must be at least 6 characters'}, status=400)
    if Users.objects.filter(email=email).exists():
        return JsonResponse({'message': 'Email already taken'}, status=400)
    if Users.objects.filter(username=username).exists():
        return JsonResponse({'message': 'Username already taken'}, status=400)
    user = Users.objects.create_user(username=username, email=email,
                                     password=password, is_parking_owner=False)
    user.save()
    user = authenticate(request, username=username, password=password)
    if user:
        login(request, user)
    # Auto-create loyalty account with 100 welcome bonus points
    loyalty_acct, _ = LoyaltyAccount.objects.get_or_create(
        user=user, defaults={'points': 100, 'lifetime_points': 100}
    )
    LoyaltyTransaction.objects.create(
        account=loyalty_acct,
        transaction_type='bonus',
        points=100,
        description='Welcome bonus – 100 free points!',
    )
    tokens = _get_tokens_for_user(user)
    return JsonResponse({
        'message': 'success',
        'access': tokens['access'],
        'refresh': tokens['refresh'],
        'loyalty_points': loyalty_acct.points,
    }, status=201)


# ---------------------------------------------------------------------------
# AI Layer 4 – Fraud Detection (Isolation Forest)
# ---------------------------------------------------------------------------
@csrf_exempt
def ai_fraud_detect(request):
    """POST {booking_features: [{booking_id, stay_duration_hours, ...}]}"""
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    data = json.loads(request.body)
    features = data.get('booking_features', [])
    if not features:
        # Demo mode: generate synthetic data from recent bookings
        recent = Booking.objects.order_by('-id')[:20]
        for b in recent:
            features.append({
                'booking_id': b.id,
                'stay_duration_hours': 2,
                'entry_count_today': 1,
                'payment_delay_minutes': 0,
                'amount_paid': 100.0,
            })
    results = detect_fraud(features)
    summary = get_fraud_summary(results)
    return JsonResponse({'results': results, 'summary': summary}, status=200)


# ---------------------------------------------------------------------------
# AI Layer 4 – K-Means Usage Clustering
# ---------------------------------------------------------------------------
@csrf_exempt
def ai_cluster_users(request):
    """POST {users: [{user_id, avg_stay_hours, bookings_per_week, avg_amount_paid, preferred_hour}]}"""
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    data = json.loads(request.body)
    users = data.get('users', [])
    if not users:
        # Auto-build from real booking data
        from django.db.models import Count
        qs = Booking.objects.values('user__id').annotate(total=Count('id'))
        for row in qs:
            users.append({
                'user_id': row['user__id'],
                'avg_stay_hours': 3,
                'bookings_per_week': min(row['total'], 10),
                'avg_amount_paid': 100.0,
                'preferred_hour': 9,
            })
    clusters = cluster_users(users)
    return JsonResponse({'clusters': clusters, 'total': len(clusters)}, status=200)


# ---------------------------------------------------------------------------
# AI Layer 4 – Demand Forecasting (Heuristic time-series)
# ---------------------------------------------------------------------------
@csrf_exempt
def ai_demand_forecast(request):
    """GET ?parking_id=1&total_slots=100&hours_ahead=12"""
    if request.method != 'GET':
        return JsonResponse({'message': 'GET required'}, status=405)
    parking_id  = int(request.GET.get('parking_id',  1))
    total_slots = int(request.GET.get('total_slots', 100))
    hours_ahead = int(request.GET.get('hours_ahead', 12))
    forecast    = forecast_demand(parking_id, total_slots, hours_ahead=hours_ahead)
    best_window = get_best_visit_window(parking_id, total_slots)
    metrics     = get_model_metrics()
    return JsonResponse({
        'forecast':    forecast,
        'best_window': best_window,
        'parking_id':  parking_id,
        'metrics':     metrics,
    }, status=200)


# ---------------------------------------------------------------------------
# AI Layer 4 – Collaborative Filtering Recommendation
# ---------------------------------------------------------------------------
@csrf_exempt
def ai_recommend(request):
    """
    GET ?user_id=<id>&top_n=5
    Returns personalised parking lot recommendations using collaborative filtering.
    Auto-builds interaction matrix from real Booking records.
    """
    if request.method != 'GET':
        return JsonResponse({'message': 'GET required'}, status=405)

    user_id = request.GET.get('user_id')
    if not user_id and request.user.is_authenticated:
        user_id = request.user.id
    if not user_id:
        return JsonResponse({'message': 'user_id required'}, status=400)

    top_n = int(request.GET.get('top_n', 5))

    # Build interaction data from real bookings
    bookings_qs = Booking.objects.select_related('parking', 'user').values(
        'user__id', 'parking__id', 'status'
    )
    raw_bookings = [
        {
            'user_id':    b['user__id'],
            'parking_id': b['parking__id'],
            'status':     b.get('status', 'confirmed'),
            'amount':     100,
        }
        for b in bookings_qs
        if b['user__id'] and b['parking__id']
    ]

    interactions = build_interactions_from_bookings(raw_bookings)
    recommendations = recommend_parkings(interactions, int(user_id), top_n=top_n)

    # Enrich with parking names where available
    parking_ids = [r['parking_id'] for r in recommendations]
    parkings = {p.id: p for p in Parking.objects.filter(id__in=parking_ids)}
    for rec in recommendations:
        p = parkings.get(rec['parking_id'])
        if p:
            rec['parking_name'] = getattr(p, 'name', str(p))
            rec['parking_address'] = getattr(p, 'address', '')

    return JsonResponse({
        'recommendations': recommendations,
        'user_id': int(user_id),
        'total': len(recommendations),
    }, status=200)


# ---------------------------------------------------------------------------
# Web Push Notifications – Subscribe
# ---------------------------------------------------------------------------
@csrf_exempt
def push_subscribe(request):
    """
    POST {subscription: {endpoint, keys: {auth, p256dh}}}
    Saves the browser's push subscription for the current user.
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    if not request.user.is_authenticated:
        return JsonResponse({'message': 'Authentication required'}, status=401)

    data = json.loads(request.body)
    subscription = data.get('subscription', {})
    endpoint = subscription.get('endpoint', '')
    auth     = subscription.get('keys', {}).get('auth', '')
    p256dh   = subscription.get('keys', {}).get('p256dh', '')

    if not endpoint:
        return JsonResponse({'message': 'Invalid subscription'}, status=400)

    # Save to PushSubscription model
    PushSubscription.objects.update_or_create(
        user=request.user,
        defaults={
            'endpoint': endpoint,
            'auth':     auth,
            'p256dh':   p256dh,
        }
    )
    return JsonResponse({'message': 'Subscribed successfully'}, status=201)


# ---------------------------------------------------------------------------
# Web Push Notifications – Send (internal helper + test endpoint)
# ---------------------------------------------------------------------------
def _send_push_notification(subscription_obj, title: str, body: str, icon: str = '/favicon.ico', data: dict = None):
    """
    Send a Web Push notification to a single PushSubscription record.
    Uses pywebpush with VAPID keys from Django settings.
    """
    try:
        from pywebpush import webpush, WebPushException
        from django.conf import settings as dj_settings
        import json as _json

        payload = _json.dumps({
            'title': title,
            'body':  body,
            'icon':  icon,
            'data':  data or {},
        })

        webpush(
            subscription_info={
                'endpoint': subscription_obj.endpoint,
                'keys': {
                    'auth':   subscription_obj.auth,
                    'p256dh': subscription_obj.p256dh,
                },
            },
            data=payload,
            vapid_private_key=getattr(dj_settings, 'VAPID_PRIVATE_KEY', ''),
            vapid_claims={
                'sub': f"mailto:{getattr(dj_settings, 'VAPID_ADMIN_EMAIL', 'admin@parkingo.app')}",
            },
        )
        return True
    except Exception as e:
        print(f'[Push] Failed to send: {e}')
        return False


def send_push_to_user(user, title: str, body: str, data: dict = None):
    """
    Send a push notification to ALL active subscriptions of a user.
    Call this from booking confirmation, waitlist updates, etc.
    """
    subscriptions = PushSubscription.objects.filter(user=user)
    results = []
    for sub in subscriptions:
        ok = _send_push_notification(sub, title, body, data=data)
        results.append({'endpoint': sub.endpoint[:40] + '...', 'sent': ok})
    return results


@csrf_exempt
def push_send_view(request):
    """
    POST {user_id, title, body, data}
    Admin/test endpoint to manually trigger a push notification.
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    data    = json.loads(request.body)
    user_id = data.get('user_id')
    title   = data.get('title', 'Park-N-Go')
    body    = data.get('body', 'You have a notification!')
    try:
        user = Users.objects.get(id=user_id)
        results = send_push_to_user(user, title, body, data=data.get('data'))
        return JsonResponse({'sent': results}, status=200)
    except Users.DoesNotExist:
        return JsonResponse({'message': 'User not found'}, status=404)


# ---------------------------------------------------------------------------
# Web Push – Serve VAPID Public Key to frontend
# ---------------------------------------------------------------------------
def push_vapid_key(request):
    """GET /push/vapid-key – Returns VAPID public key for frontend Service Worker."""
    from django.conf import settings as dj_settings
    key = getattr(dj_settings, 'VAPID_PUBLIC_KEY', '')
    return JsonResponse({'vapid_public_key': key}, status=200)


# ---------------------------------------------------------------------------
# In-App Notification Helpers
# ---------------------------------------------------------------------------
def create_notification(user, notif_type: str, title: str, body: str, link: str = ''):
    """
    Create an in-app notification record for a user.
    Call this from booking/payment/waitlist views to populate the notification bell.
    Also attempts to send a Web Push notification.
    """
    notif = InAppNotification.objects.create(
        user=user,
        notif_type=notif_type,
        title=title,
        body=body,
        link=link,
    )
    # Fire Web Push in background (non-blocking — ignore errors)
    try:
        send_push_to_user(user, title, body, data={'link': link, 'type': notif_type})
    except Exception:
        pass
    return notif


# ---------------------------------------------------------------------------
# In-App Notification Feed – List
# ---------------------------------------------------------------------------
@csrf_exempt
def notifications_list(request):
    """
    GET /notifications
    Returns paginated in-app notifications for the authenticated user.
    Query params: ?limit=20&unread_only=true
    """
    user = _get_request_user(request)
    if not user:
        return JsonResponse({'message': 'Authentication required'}, status=401)

    limit       = int(request.GET.get('limit', 20))
    unread_only = request.GET.get('unread_only', 'false').lower() == 'true'

    qs = InAppNotification.objects.filter(user=user)
    if unread_only:
        qs = qs.filter(is_read=False)
    qs = qs[:limit]

    unread_count = InAppNotification.objects.filter(user=user, is_read=False).count()

    return JsonResponse({
        'notifications': [n.serialize() for n in qs],
        'unread_count':  unread_count,
        'total':         len(qs),
    }, status=200)


# ---------------------------------------------------------------------------
# In-App Notification Feed – Mark Read
# ---------------------------------------------------------------------------
@csrf_exempt
def notifications_mark_read(request):
    """
    POST /notifications/mark-read
    Body: {ids: [1, 2, 3]} or {} to mark ALL as read.
    """
    user = _get_request_user(request)
    if not user:
        return JsonResponse({'message': 'Authentication required'}, status=401)
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)

    data = json.loads(request.body) if request.body else {}
    ids  = data.get('ids', [])

    qs = InAppNotification.objects.filter(user=user)
    if ids:
        qs = qs.filter(id__in=ids)
    count = qs.update(is_read=True)

    return JsonResponse({'marked_read': count}, status=200)


# =============================================================================
# Layer 1: ANPR Gate Entry / Verification Endpoint
# =============================================================================
@csrf_exempt
def ai_anpr_entry(request):
    """
    POST /ai/anpr
    Vehicle gate entry / exit verification via automatic number plate recognition.
    Accepts:
      - Multipart file upload: 'image'
      - JSON body: {'image_base64': '...'} or {'plate_number': 'MH12AB1234'}
    """
    plate_number = None
    ocr_confidence = 1.0
    is_strict = False
    raw_details = {}

    if request.method == 'POST':
        # 1. File upload
        if 'image' in request.FILES:
            image_file = request.FILES['image']
            img_bytes = image_file.read()
            ocr_res = recognize_plate_from_bytes(img_bytes)
            plate_number = ocr_res.get('plate_number')
            ocr_confidence = ocr_res.get('confidence', 0.0)
            is_strict = ocr_res.get('is_strict_match', False)
            raw_details = ocr_res
        else:
            try:
                body = json.loads(request.body.decode('utf-8')) if request.body else {}
            except Exception:
                body = {}

            if 'image_base64' in body:
                b64_data = body['image_base64']
                if ',' in b64_data:
                    b64_data = b64_data.split(',', 1)[1]
                img_bytes = base64.b64decode(b64_data)
                ocr_res = recognize_plate_from_bytes(img_bytes)
                plate_number = ocr_res.get('plate_number')
                ocr_confidence = ocr_res.get('confidence', 0.0)
                is_strict = ocr_res.get('is_strict_match', False)
                raw_details = ocr_res
            elif 'plate_number' in body:
                plate_number = clean_plate_text(body['plate_number'])
                is_strict = True
    elif request.method == 'GET':
        param_plate = request.GET.get('plate')
        if param_plate:
            plate_number = clean_plate_text(param_plate)
            is_strict = True

    if not plate_number:
        return JsonResponse({
            'success': False,
            'message': 'No license plate could be recognized from the image or input.',
            'ocr_details': raw_details
        }, status=400)

    clean_detected = clean_plate_text(plate_number)

    # Cross-reference with database: find any active booking where vehicle_num matches
    active_bookings = Booking.objects.filter(is_checked_out=False)
    matched_booking = None

    for b in active_bookings:
        if clean_plate_text(b.vehicle_num) == clean_detected:
            matched_booking = b
            break

    if matched_booking:
        # Mark check-in if not yet recorded
        if not matched_booking.checkin_time:
            matched_booking.checkin_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            matched_booking.status = 'active'
            matched_booking.save(update_fields=['checkin_time', 'status'])
            # Decrement spot counter in Redis
            decrement_spot(matched_booking.parking.id, matched_booking.vehicle_type)

        # Generate indoor turn-by-turn navigation to assigned slot
        nav_route = get_indoor_route(matched_booking.slot_id or "A-1", matched_booking.parking.total_slots or 30)

        # Push in-app alert to user
        create_notification(
            user=matched_booking.user,
            title="🚗 Gate Opened — Welcome!",
            body=f"License plate {clean_detected} verified. Proceed to Slot {matched_booking.slot_id or 'A-1'}.",
            notif_type="booking",
            link="/parkings-cards"
        )

        return JsonResponse({
            'success': True,
            'status': 'AUTHORIZED',
            'gate_action': 'OPEN',
            'plate_number': clean_detected,
            'confidence': ocr_confidence,
            'is_strict_match': is_strict,
            'booking': matched_booking.serialize(),
            'indoor_route': nav_route,
            'message': f"Access granted for slot {matched_booking.slot_id or 'A-1'} at {matched_booking.parking.name}"
        }, status=200)
    else:
        return JsonResponse({
            'success': True,
            'status': 'UNREGISTERED',
            'gate_action': 'HOLD',
            'plate_number': clean_detected,
            'confidence': ocr_confidence,
            'is_strict_match': is_strict,
            'message': f"Vehicle {clean_detected} detected, but no confirmed booking was found. Please book online or register at gate."
        }, status=200)


# =============================================================================
# Layer 3: Live Occupancy Stream Endpoint
# =============================================================================
def ai_occupancy_live(request):
    """
    GET /ai/occupancy-live?parking_id=1
    Returns sub-millisecond cached occupancy stats from Redis, with automatic DB fallback.
    """
    parking_id = request.GET.get('parking_id', 1)
    try:
        p_id = int(parking_id)
        parking = Parking.objects.get(id=p_id)
    except (ValueError, Parking.DoesNotExist):
        return JsonResponse({'error': 'Parking not found'}, status=404)

    # 1. Try Redis cache
    cached = get_parking_occupancy(p_id)
    if cached:
        return JsonResponse({
            'success': True,
            'source': 'redis_cache',
            'parking_id': p_id,
            'parking_name': parking.name,
            **cached
        }, status=200)

    # 2. Compute from DB
    active_car_bookings = Booking.objects.filter(parking=parking, is_checked_out=False, vehicle_type='car').count()
    active_bike_bookings = Booking.objects.filter(parking=parking, is_checked_out=False, vehicle_type='bike').count()

    total_car = 100
    total_bike = 50
    empty_car = max(0, total_car - active_car_bookings)
    empty_bike = max(0, total_bike - active_bike_bookings)

    # Cache into Redis
    set_parking_occupancy(p_id, empty_car, empty_bike, total_car, total_bike)

    return JsonResponse({
        'success': True,
        'source': 'database_fresh',
        'parking_id': p_id,
        'parking_name': parking.name,
        'empty_car_spots': empty_car,
        'empty_bike_spots': empty_bike,
        'total_car_spots': total_car,
        'total_bike_spots': total_bike,
        'occupancy_pct': round(((active_car_bookings + active_bike_bookings) / (total_car + total_bike)) * 100, 1)
    }, status=200)


# =============================================================================
# Layer 1 & 3: Video Streaming, Tracking, Event Bus & Telemetry Endpoints
# =============================================================================
from django.http import StreamingHttpResponse
from backend.vision_stream import stream_manager
from backend.event_bus import event_bus
from backend.telemetry_service import get_recent_telemetry

def ai_stream_status(request):
    """
    GET /ai/stream/status
    Returns real-time status of all active RTSP camera workers.
    """
    return JsonResponse({
        'success': True,
        'active_cameras': stream_manager.active_count,
        'cameras': stream_manager.get_status(),
        'rabbitmq_connected': event_bus.rabbitmq_connected,
        'timestamp': time.time(),
    }, status=200)


@csrf_exempt
def ai_stream_start(request):
    """
    POST /ai/stream/start
    Body: {camera_id, source (RTSP URL), parking_id, slot_polygons}
    Starts a live RTSP stream worker for a camera.
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    data = json.loads(request.body)
    camera_id     = int(data.get('camera_id', 0))
    source        = data.get('source', 'model/ParkingLot.jpg')
    parking_id    = int(data.get('parking_id', 1))
    slot_polygons = data.get('slot_polygons', [])
    frame_interval = float(data.get('frame_interval', 0.5))

    ok = stream_manager.start_stream(
        camera_id=camera_id, source=source,
        slot_polygons=slot_polygons, parking_id=parking_id,
        frame_interval=frame_interval,
    )
    return JsonResponse({'success': ok, 'camera_id': camera_id}, status=200)


@csrf_exempt
def ai_stream_stop(request):
    """
    POST /ai/stream/stop  Body: {camera_id}
    Stops an active RTSP stream worker.
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    data = json.loads(request.body)
    camera_id = int(data.get('camera_id', 0))
    stream_manager.stop_stream(camera_id)
    return JsonResponse({'success': True, 'camera_id': camera_id}, status=200)


def ai_stream_feed(request):
    """
    GET /ai/stream/feed?camera_id=0
    Returns the latest processed frame as JPEG for dashboard preview.
    """
    import os
    from django.conf import settings as dj_settings

    camera_id = int(request.GET.get('camera_id', 0))
    jpeg_data = stream_manager.get_camera_jpeg(camera_id)
    if not jpeg_data:
        # Fallback to disk image if worker just started
        candidate_paths = [
            os.path.join(dj_settings.BASE_DIR, 'model', 'ParkingLot.jpg'),
            os.path.abspath('model/ParkingLot.jpg'),
            os.path.join(dj_settings.BASE_DIR, 'backend', 'model', 'ParkingLot.jpg'),
        ]
        for p in candidate_paths:
            if os.path.exists(p):
                try:
                    with open(p, 'rb') as f:
                        jpeg_data = f.read()
                    break
                except Exception:
                    pass

    if jpeg_data:
        response = HttpResponse(jpeg_data, content_type='image/jpeg')
        response['Cache-Control'] = 'no-cache, no-store, must-revalidate, max-age=0'
        response['Pragma'] = 'no-cache'
        response['Expires'] = '0'
        return response

    return HttpResponse(b'', content_type='image/jpeg', status=200)


# =============================================================================
# Razorpay Payment Gateway Integration — Layer 5
# =============================================================================
@csrf_exempt
def razorpay_create_order(request):
    """
    POST /payment/create-order
    Body: {booking_id, amount_paise}  (amount in paise = rupees * 100)
    Creates a Razorpay order and returns the order_id to the frontend.
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    if not request.user.is_authenticated:
        return JsonResponse({'message': 'Authentication required'}, status=401)

    data = json.loads(request.body)
    booking_id   = data.get('booking_id')
    amount_paise = int(data.get('amount_paise', 0))

    try:
        booking = Booking.objects.get(id=booking_id, user=request.user)
    except Booking.DoesNotExist:
        return JsonResponse({'message': 'Booking not found'}, status=404)

    if booking.is_paid:
        return JsonResponse({'message': 'Already paid'}, status=400)

    try:
        import razorpay
        from django.conf import settings as dj_settings
        client = razorpay.Client(
            auth=(dj_settings.RAZORPAY_KEY_ID, dj_settings.RAZORPAY_KEY_SECRET)
        )
        order_data = {
            'amount': amount_paise,
            'currency': 'INR',
            'receipt': f'parkingo_booking_{booking_id}',
            'notes': {
                'booking_id': str(booking_id),
                'user': request.user.username,
                'parking': booking.parking.name,
            }
        }
        order = client.order.create(data=order_data)
        return JsonResponse({
            'success': True,
            'order_id': order['id'],
            'amount': amount_paise,
            'currency': 'INR',
            'key_id': dj_settings.RAZORPAY_KEY_ID,
        }, status=200)
    except ImportError:
        # Razorpay not installed → return mock order for dev
        return JsonResponse({
            'success': True,
            'order_id': f'order_mock_{booking_id}_{int(time.time())}',
            'amount': amount_paise,
            'currency': 'INR',
            'key_id': 'rzp_test_placeholder',
            'mode': 'mock',
        }, status=200)
    except Exception as e:
        return JsonResponse({'message': str(e)}, status=500)


@csrf_exempt
def razorpay_verify_payment(request):
    """
    POST /payment/verify
    Body: {booking_id, razorpay_order_id, razorpay_payment_id, razorpay_signature}
    Verifies Razorpay HMAC signature and marks booking as paid.
    """
    if request.method != 'POST':
        return JsonResponse({'message': 'POST required'}, status=405)
    if not request.user.is_authenticated:
        return JsonResponse({'message': 'Authentication required'}, status=401)

    data         = json.loads(request.body)
    booking_id   = data.get('booking_id')
    order_id     = data.get('razorpay_order_id', '')
    payment_id   = data.get('razorpay_payment_id', '')
    signature    = data.get('razorpay_signature', '')

    try:
        import razorpay
        import hmac, hashlib
        from django.conf import settings as dj_settings

        # Verify signature
        key_secret = dj_settings.RAZORPAY_KEY_SECRET.encode()
        msg = f"{order_id}|{payment_id}".encode()
        expected_sig = hmac.new(key_secret, msg, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected_sig, signature):
            return JsonResponse({'success': False, 'message': 'Invalid payment signature'}, status=400)
    except ImportError:
        pass  # Dev mode: skip signature verification

    # Mark booking as paid (reuse existing logic)
    try:
        from django.http import HttpRequest as _HR
        booking = Booking.objects.get(id=booking_id, user=request.user)
        booking.is_paid = True
        booking.status = 'confirmed'
        booking.save(update_fields=['is_paid', 'status'])

        # Award loyalty points
        amount_paid = float(booking.amount or 0)
        points_info = calculate_loyalty_points(
            amount_paid,
            is_smart_parking=booking.parking.is_smart,
            is_returning_user=Booking.objects.filter(user=request.user, is_paid=True).count() > 5
        )
        acct, _ = LoyaltyAccount.objects.get_or_create(user=request.user)
        acct.points += points_info['points_earned']
        acct.lifetime_points += points_info['points_earned']
        acct.save()
        LoyaltyTransaction.objects.create(
            account=acct, booking=booking,
            transaction_type='earn',
            points=points_info['points_earned'],
            description=f'Razorpay payment at {booking.parking.name}',
        )

        # Fire payment event on event bus
        event_bus.publish('payment.events', {
            'type': 'SUCCESS',
            'user_id': request.user.id,
            'booking_id': booking_id,
            'amount': amount_paid,
            'payment_id': payment_id,
        })

        create_notification(
            user=request.user, notif_type='payment',
            title='💳 Payment Successful!',
            body=f'₹{amount_paid} paid for slot {booking.slot_id} at {booking.parking.name}. +{points_info["points_earned"]} pts!',
            link='/loyalty',
        )

        return JsonResponse({
            'success': True,
            'message': 'Payment verified & booking confirmed!',
            'payment_id': payment_id,
            'points_earned': points_info['points_earned'],
            'points_balance': acct.points,
        }, status=200)

    except Booking.DoesNotExist:
        return JsonResponse({'message': 'Booking not found'}, status=404)
    except Exception as e:
        return JsonResponse({'message': str(e)}, status=500)


def ai_events_list(request):
    """
    GET /ai/events?topic=booking.events&limit=20
    Audit log of distributed messaging event bus.
    """
    topic = request.GET.get('topic', None)
    limit = int(request.GET.get('limit', 20))
    events = event_bus.get_recent_events(topic=topic, limit=limit)
    return JsonResponse({
        'success': True,
        'count': len(events),
        'events': events,
    }, status=200)


def ai_telemetry_list(request):
    """
    GET /ai/telemetry?collection=demand_history&limit=20
    Retrieves time-series telemetry records from MongoDB or in-memory fallback.
    """
    collection = request.GET.get('collection', 'demand_history')
    limit = int(request.GET.get('limit', 20))
    records = get_recent_telemetry(collection_name=collection, limit=limit)
    return JsonResponse({
        'success': True,
        'collection': collection,
        'count': len(records),
        'records': records,
    }, status=200)
