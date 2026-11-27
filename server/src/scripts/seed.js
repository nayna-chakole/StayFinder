/**
 * StayFinder Database Seeder Script
 * Connects to MongoDB and seeds demo Host account and realistic property listings
 * Run via: npm run seed
 */

import mongoose from 'mongoose';
import User from '../models/User.js';
import Listing from '../models/Listing.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { config } from '../config/env.js';

export const SAMPLE_LISTINGS = [
  {
    title: 'The Glass House - Aspen Alpine Sanctuary',
    description:
      'Immerse yourself in mountain luxury with floor-to-ceiling glass walls overlooking snow-capped peaks. Features heated stone floors, indoor fireplace, private cedar sauna, gourmet chef kitchen, and direct ski-in/ski-out access.',
    category: 'cabin',
    location: {
      address: '420 Hunter Creek Road',
      city: 'Aspen',
      state: 'Colorado',
      country: 'United States',
      postalCode: '81611',
    },
    coordinates: {
      lat: 39.1911,
      lng: -106.8175,
    },
    pricePerNight: 450,
    cleaningFee: 90,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 4,
    bathrooms: 3,
    images: [
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: [
      'Wifi',
      'Kitchen',
      'Free parking on premises',
      'Air conditioning',
      'Hot tub',
      'Dedicated workspace',
      'Ski-in / ski-out',
    ],
  },
  {
    title: 'Pacific Horizon Villa & Infinity Pool',
    description:
      'Perched on the private bluffs of Malibu, this architectural masterpiece features uninterrupted 180-degree ocean views, private heated infinity pool, expansive deck with fire pit, and private staircase to secluded beach cove.',
    category: 'beachfront',
    location: {
      address: '28000 Pacific Coast Highway',
      city: 'Malibu',
      state: 'California',
      country: 'United States',
      postalCode: '90265',
    },
    coordinates: {
      lat: 34.0259,
      lng: -118.7798,
    },
    pricePerNight: 890,
    cleaningFee: 150,
    maxGuests: 8,
    capacity: 8,
    bedrooms: 4,
    beds: 5,
    bathrooms: 4.5,
    images: [
      'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: [
      'Wifi',
      'Kitchen',
      'Pool',
      'Free parking on premises',
      'Beach access',
      'Hot tub',
      'BBQ grill',
    ],
  },
  {
    title: 'Historic Haussmannian Loft near Le Marais',
    description:
      'Sunlit Parisian loft with soaring ceilings, herringbone oak parquetry, original marble mantels, and custom brass fixtures. Walking distance to world-class art galleries, bistros, and the Seine.',
    category: 'apartment',
    location: {
      address: '14 Rue de Turenne',
      city: 'Paris',
      state: 'Île-de-France',
      country: 'France',
      postalCode: '75004',
    },
    coordinates: {
      lat: 48.8566,
      lng: 2.3522,
    },
    pricePerNight: 285,
    cleaningFee: 65,
    maxGuests: 3,
    capacity: 3,
    bedrooms: 1,
    beds: 2,
    bathrooms: 1,
    images: [
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: [
      'Wifi',
      'Kitchen',
      'Dedicated workspace',
      'Washer',
      'TV',
    ],
  },
  {
    title: 'The Cedar Treehouse in Mt. Rainier Forest',
    description:
      'Elevated living amongst old-growth Douglas firs. Features wrap-around suspension bridge, outdoor copper soaking tub, wood-burning stove, and stargazing skylights over the loft bedroom.',
    category: 'treehouse',
    location: {
      address: 'Forest Trail Road 42',
      city: 'Ashford',
      state: 'Washington',
      country: 'United States',
      postalCode: '98304',
    },
    coordinates: {
      lat: 46.7584,
      lng: -122.0298,
    },
    pricePerNight: 320,
    cleaningFee: 50,
    maxGuests: 2,
    capacity: 2,
    bedrooms: 1,
    beds: 1,
    bathrooms: 1,
    images: [
      'https://images.unsplash.com/photo-1488462237308-ecaa28b729d7?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: [
      'Wifi',
      'Kitchen',
      'Free parking on premises',
      'Hot tub',
      'Patio or balcony',
    ],
  },
  {
    title: 'Matterhorn Peak Chalet & Spa',
    description:
      'Authentic Swiss timber chalet with direct view of the iconic Matterhorn. Features Finnish sauna, open stone fireplace, wine cellar, and outdoor heated jacuzzi overlooking the alpine village.',
    category: 'cabin',
    location: {
      address: 'Riedweg 88',
      city: 'Zermatt',
      state: 'Valais',
      country: 'Switzerland',
      postalCode: '3920',
    },
    coordinates: {
      lat: 45.9765,
      lng: 7.7491,
    },
    pricePerNight: 620,
    cleaningFee: 110,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 4,
    bathrooms: 2.5,
    images: [
      'https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: [
      'Wifi',
      'Kitchen',
      'Hot tub',
      'Dedicated workspace',
      'Ski-in / ski-out',
    ],
  },
  {
    title: 'Modern Ryokan & Zen Garden in Gion',
    description:
      'Seamless fusion of traditional Japanese tatami architecture and contemporary minimalism. Features private cypress cedar bath (hinoki ofuro), peaceful rock garden, tea ceremony alcove, and modern climate control.',
    category: 'heritage',
    location: {
      address: 'Higashiyama-ku Gionmachi',
      city: 'Kyoto',
      state: 'Kansai',
      country: 'Japan',
      postalCode: '605-0074',
    },
    coordinates: {
      lat: 35.0037,
      lng: 135.7772,
    },
    pricePerNight: 395,
    cleaningFee: 75,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 3,
    bathrooms: 1.5,
    images: [
      'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1528164344705-475426879c0d?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: [
      'Wifi',
      'Kitchen',
      'Air conditioning',
      'Dedicated workspace',
      'Patio or balcony',
    ],
  },
  {
    title: 'Sun-Drenched Portuguese Heritage Villa in Candolim',
    description:
      'Restored 19th-century Goan-Portuguese villa with high vaulted ceilings, private turquoise swimming pool, frangipani courtyards, and just a short walk to Candolim Beach.',
    category: 'beachfront',
    location: {
      address: 'Aguada-Siolim Coastal Road',
      city: 'Goa',
      state: 'Goa',
      country: 'India',
      postalCode: '403515',
    },
    coordinates: {
      lat: 15.518,
      lng: 73.766,
    },
    pricePerNight: 240,
    cleaningFee: 50,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 3,
    bathrooms: 3,
    images: [
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Pool', 'Wifi', 'Air conditioning', 'Kitchen', 'Breakfast included', 'Beach access'],
  },
  {
    title: 'Himalayan Cedar Chalet with Solang Valley Views',
    description:
      'Traditional hand-carved cedar timber chalet perched above Old Manali. Enjoy roaring wood-burning stone fireplaces, panoramic views of snow-dusted pine peaks, and private apple orchard trails.',
    category: 'mountains',
    location: {
      address: 'Upper Clubhouse Road',
      city: 'Manali',
      state: 'Himachal Pradesh',
      country: 'India',
      postalCode: '175131',
    },
    coordinates: {
      lat: 32.253,
      lng: 77.175,
    },
    pricePerNight: 135,
    cleaningFee: 35,
    maxGuests: 5,
    capacity: 5,
    bedrooms: 2,
    beds: 3,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Fireplace', 'Mountain view', 'Wifi', 'Heating', 'Balcony', 'Dedicated workspace'],
  },
  {
    title: 'Royal Rajputana Heritage Haveli & Courtyard',
    description:
      'Authentic royal haveli suite featuring handcrafted jharokha balconies, marble arches, regal four-poster bed, and a private sandstone courtyard garden in Jaipur.',
    category: 'heritage',
    location: {
      address: 'Subhash Marg, C-Scheme',
      city: 'Jaipur',
      state: 'Rajasthan',
      country: 'India',
      postalCode: '302001',
    },
    coordinates: {
      lat: 26.9124,
      lng: 75.7873,
    },
    pricePerNight: 185,
    cleaningFee: 40,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Wifi', 'Air conditioning', 'Courtyard', 'Breakfast included', 'Free parking'],
  },
  {
    title: 'Lake Pichola Palace View Mewar Villa',
    description:
      'Waterfront heritage estate with direct sunset views over the illuminated City Palace and Jag Mandir. Rooftop candlelight terrace dining and heritage Mewari decor.',
    category: 'heritage',
    location: {
      address: 'Lal Ghat Waterfront',
      city: 'Udaipur',
      state: 'Rajasthan',
      country: 'India',
      postalCode: '313001',
    },
    coordinates: {
      lat: 24.5764,
      lng: 73.6835,
    },
    pricePerNight: 260,
    cleaningFee: 50,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1590073242678-70ee3fc28e8e?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Lake view', 'Rooftop terrace', 'Wifi', 'Air conditioning', 'Butler service'],
  },
  {
    title: 'Arabian Sea Panoramic Sky Penthouse in Bandra',
    description:
      'Ultra-modern 28th-floor luxury apartment overlooking the Bandra-Worli Sea Link. Floor-to-ceiling glass, Italian marble interiors, designer acoustic entertainment suite, and sunset balcony.',
    category: 'city',
    location: {
      address: 'Carter Road, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400050',
    },
    coordinates: {
      lat: 19.0657,
      lng: 72.8258,
    },
    pricePerNight: 310,
    cleaningFee: 60,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1570168007204-dfb528c6958f?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Sea view', 'High-speed Wifi', 'Gym', 'Elevator', 'Kitchen', 'Air conditioning'],
  },
  {
    title: 'Lutyens Colonial Courtyard Estate in Central Delhi',
    description:
      'Graceful whitewashed heritage bungalow featuring private wrap-around verandas, landscaped emerald lawns, antique teak woodwork, and vintage library room near India Gate.',
    category: 'heritage',
    location: {
      address: 'Amrita Shergill Marg',
      city: 'Delhi',
      state: 'Delhi',
      country: 'India',
      postalCode: '110003',
    },
    coordinates: {
      lat: 28.5983,
      lng: 77.225,
    },
    pricePerNight: 275,
    cleaningFee: 55,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 3,
    bathrooms: 3,
    images: [
      'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Garden', 'Wifi', 'Air conditioning', 'Chef available', 'Secure parking'],
  },
  {
    title: 'Silicon Valley Penthouse with Private Terrace Garden',
    description:
      'Sleek duplex penthouse overlooking Bengaluru skyline in Indiranagar. Rooftop hydroponic garden, automated lighting, ergonomic workstation, and artisanal espresso bar.',
    category: 'city',
    location: {
      address: '100 Feet Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560038',
    },
    coordinates: {
      lat: 12.9784,
      lng: 77.6408,
    },
    pricePerNight: 195,
    cleaningFee: 45,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Terrace garden', 'Fiber Wifi', 'EV charger', 'Kitchen', 'Air conditioning'],
  },
  {
    title: 'Emerald Cloud Tea Plantation Estate in Munnar',
    description:
      'Perched on misty slopes of Western Ghats amidst rolling tea gardens. Features colonial fireplace, valley sunrise deck, fresh estate tea tastings, and guided bird-watching walks.',
    category: 'mountains',
    location: {
      address: 'Mattupetty Road',
      city: 'Munnar',
      state: 'Kerala',
      country: 'India',
      postalCode: '685612',
    },
    coordinates: {
      lat: 10.0889,
      lng: 77.0595,
    },
    pricePerNight: 165,
    cleaningFee: 35,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 4,
    bathrooms: 3,
    images: [
      'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Mountain view', 'Tea garden trails', 'Fireplace', 'Wifi', 'Breakfast included'],
  },
  {
    title: 'Ganga Riverside Sanctuary & Yoga Pavilion',
    description:
      'Peaceful riverfront retreat on the banks of sacred Ganges with private pebble beach access, open-air teak meditation deck, Ayurvedic spa bath, and mountain vistas.',
    category: 'unique',
    location: {
      address: 'Tapovan Badrinath Highway',
      city: 'Rishikesh',
      state: 'Uttarakhand',
      country: 'India',
      postalCode: '249192',
    },
    coordinates: {
      lat: 30.1341,
      lng: 78.3243,
    },
    pricePerNight: 140,
    cleaningFee: 30,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1600100397608-f010f4438317?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['River view', 'Yoga pavilion', 'Wifi', 'Organic meals', 'Peaceful garden'],
  },
  {
    title: 'Monsoon Mist Cliffside Villa with Heated Pool',
    description:
      'Dramatic contemporary villa cantilevered over the Sahyadri mountains with private heated infinity pool, sunken fire pit, outdoor barbecue gazebo, and misty waterfall views.',
    category: 'luxury',
    location: {
      address: 'Khandala Hills',
      city: 'Lonavala',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '410401',
    },
    coordinates: {
      lat: 18.7557,
      lng: 73.4091,
    },
    pricePerNight: 290,
    cleaningFee: 60,
    maxGuests: 8,
    capacity: 8,
    bedrooms: 4,
    beds: 5,
    bathrooms: 4,
    images: [
      'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1613490493576-7fde63acd811?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Private heated pool', 'Valley view', 'Wifi', 'Air conditioning', 'BBQ grill'],
  },
  {
    title: 'Havelock Turquoise Lagoon Beach Villa',
    description:
      'Barefoot luxury beachfront villa directly on Radhanagar Beach. Features private path through coconut palms, outdoor rainforest rain shower, and coral reef snorkelling at your doorstep.',
    category: 'beachfront',
    location: {
      address: 'Beach No. 7, Radhanagar',
      city: 'Andaman Islands',
      state: 'Andaman and Nicobar',
      country: 'India',
      postalCode: '744211',
    },
    coordinates: {
      lat: 11.9812,
      lng: 92.9845,
    },
    pricePerNight: 340,
    cleaningFee: 65,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1540555700478-4be289fbecef?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Direct beach access', 'Ocean view', 'Wifi', 'Air conditioning', 'Snorkelling gear'],
  },
  {
    title: 'Bamboo Eco Sanctuary Villa nestled in Ubud',
    description:
      'Curved bamboo architectural wonder nestled among lush jungle ravines and cascading rice terraces in Bali. Private plunge pool, outdoor river-stone bathtub, and organic floating breakfast.',
    category: 'unique',
    location: {
      address: 'Jalan Raya Sayan',
      city: 'Bali',
      state: 'Bali',
      country: 'Indonesia',
      postalCode: '80571',
    },
    coordinates: {
      lat: -8.5069,
      lng: 115.2625,
    },
    pricePerNight: 230,
    cleaningFee: 45,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Private pool', 'Jungle view', 'Wifi', 'Breakfast included', 'Yoga deck'],
  },
  {
    title: 'Burj Khalifa Skyview Penthouse & Marina Terrace',
    description:
      'Gleaming 52nd-floor luxury penthouse with direct views of Burj Khalifa and the Dubai Fountains. Features private heated plunge pool on the sky deck, smart home controls, and valet.',
    category: 'luxury',
    location: {
      address: 'Downtown Boulevard',
      city: 'Dubai',
      state: 'Dubai',
      country: 'United Arab Emirates',
      postalCode: '00000',
    },
    coordinates: {
      lat: 25.1972,
      lng: 55.2744,
    },
    pricePerNight: 550,
    cleaningFee: 90,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 3,
    bathrooms: 3.5,
    images: [
      'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Burj Khalifa view', 'Sky plunge pool', 'High-speed Wifi', 'Gym', 'Concierge'],
  },
  {
    title: 'Shinjuku Neon Horizon Minimalist Penthouse',
    description:
      'Architectural masterpiece overlooking Tokyo neon skyline. Features Japanese cedar soaking bath, floor-to-ceiling glass, ultra-quiet acoustic insulation, and smart kitchen.',
    category: 'city',
    location: {
      address: 'Kabukicho 2-Chome',
      city: 'Tokyo',
      state: 'Kanto',
      country: 'Japan',
      postalCode: '160-0021',
    },
    coordinates: {
      lat: 35.6938,
      lng: 139.7034,
    },
    pricePerNight: 340,
    cleaningFee: 70,
    maxGuests: 3,
    capacity: 3,
    bedrooms: 1,
    beds: 2,
    bathrooms: 1.5,
    images: [
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Skyline view', 'Hinoki cedar bath', 'High-speed Wifi', 'Elevator', 'Subway 2 min'],
  },
  {
    title: 'Victorian Townhouse Garden Suite in South Kensington',
    description:
      'Classic red-brick London Victorian townhouse with private walled garden terrace, heritage cornices, wood-burning stove, and steps from the museums and Hyde Park.',
    category: 'heritage',
    location: {
      address: "Queen's Gate Gardens",
      city: 'London',
      state: 'Greater London',
      country: 'United Kingdom',
      postalCode: 'SW7 5LY',
    },
    coordinates: {
      lat: 51.4988,
      lng: -0.1812,
    },
    pricePerNight: 380,
    cleaningFee: 75,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Private garden', 'Fireplace', 'Wifi', 'Kitchen', 'Washer & dryer'],
  },
  {
    title: 'Trastevere Rooftop Villa with Roman Panorama',
    description:
      'Romantic Italian penthouse nestled among cobblestone alleys of Trastevere. Features sprawling pergola terrace draped in jasmine, wood-fired outdoor oven, and sunset views of Roman domes.',
    category: 'unique',
    location: {
      address: 'Via della Lungaretta',
      city: 'Rome',
      state: 'Lazio',
      country: 'Italy',
      postalCode: '00153',
    },
    coordinates: {
      lat: 41.8893,
      lng: 12.4707,
    },
    pricePerNight: 310,
    cleaningFee: 65,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Panoramic rooftop', 'Outdoor dining', 'Wifi', 'Air conditioning', 'Kitchen'],
  },
  {
    title: 'Overwater Turquoise Lagoon Pool Villa in North Malé',
    description:
      'Unrivalled luxury over water with private glass-bottom living room floor, private freshwater infinity pool, and staircase descending directly into the turquoise Indian Ocean.',
    category: 'beachfront',
    location: {
      address: 'North Malé Atoll',
      city: 'Maldives',
      state: 'Kaafu Atoll',
      country: 'Maldives',
      postalCode: '08400',
    },
    coordinates: {
      lat: 4.1755,
      lng: 73.5093,
    },
    pricePerNight: 850,
    cleaningFee: 120,
    maxGuests: 2,
    capacity: 2,
    bedrooms: 1,
    beds: 1,
    bathrooms: 1.5,
    images: [
      'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1573843981267-be1999ff37cd?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Overwater pool', 'Direct ocean access', 'Glass floor', 'Snorkeling', 'Butler service'],
  },
  {
    title: 'Chao Phraya Riverfront Modernist Penthouse',
    description:
      'Spectacular 35th-floor luxury loft directly overlooking the Chao Phraya River with private teak terrace, panoramic sunset floor-to-ceiling glass, deep soaking spa tub, and private boat shuttle to Iconsiam.',
    category: 'city',
    location: {
      address: 'Charoenkrung Road',
      city: 'Bangkok',
      state: 'Bangkok',
      country: 'Thailand',
      postalCode: '10120',
    },
    coordinates: {
      lat: 13.7234,
      lng: 100.5147,
    },
    pricePerNight: 210,
    cleaningFee: 40,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['River view', 'Wifi', 'Air conditioning', 'Infinity pool', 'Gym', 'Balcony'],
  },
  {
    title: 'Marina Bay Skyline Glass Sanctuary',
    description:
      'Ultra-luxurious architectural penthouse with direct panoramic views of the Marina Bay waterfront and Gardens by the Bay. Smart climate automation, marble en-suite bath, elevated sky pool, and 24/7 concierge.',
    category: 'luxury',
    location: {
      address: 'Marina Boulevard',
      city: 'Singapore',
      state: 'Singapore',
      country: 'Singapore',
      postalCode: '018980',
    },
    coordinates: {
      lat: 1.28,
      lng: 103.858,
    },
    pricePerNight: 480,
    cleaningFee: 85,
    maxGuests: 3,
    capacity: 3,
    bedrooms: 1,
    beds: 2,
    bathrooms: 1.5,
    images: [
      'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Skyline view', 'Sky pool', 'High-speed Wifi', 'Gym', 'Concierge', 'Air conditioning'],
  },
  {
    title: 'Bosphorus Waterfront Ottoman Yalı Suite',
    description:
      'Historic wooden Bosphorus shoreline residence with private over-water terrace watching passing maritime vessels, hand-carved cedar ceilings, authentic Turkish hammam marble bath, and sunset minaret views.',
    category: 'heritage',
    location: {
      address: 'Yeniköy Köybaşı Caddesi',
      city: 'Istanbul',
      state: 'Marmara',
      country: 'Turkey',
      postalCode: '34464',
    },
    coordinates: {
      lat: 41.1219,
      lng: 29.0706,
    },
    pricePerNight: 360,
    cleaningFee: 60,
    maxGuests: 4,
    capacity: 4,
    bedrooms: 2,
    beds: 2,
    bathrooms: 2,
    images: [
      'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Bosphorus view', 'Private water terrace', 'Hammam bath', 'Wifi', 'Breakfast included'],
  },
  {
    title: 'Honey Stone Manor & English Countryside Gardens',
    description:
      'Authentic 17th-century honey-coloured Cotswold limestone manor with manicured English rose gardens, open inglenook fireplace, exposed oak beams, flagstone floors, and footpath access to rolling green meadows.',
    category: 'countryside',
    location: {
      address: 'High Street, Chipping Campden',
      city: 'Cotswolds',
      state: 'Gloucestershire',
      country: 'United Kingdom',
      postalCode: 'GL55 6AT',
    },
    coordinates: {
      lat: 52.0511,
      lng: -1.7772,
    },
    pricePerNight: 390,
    cleaningFee: 70,
    maxGuests: 6,
    capacity: 6,
    bedrooms: 3,
    beds: 4,
    bathrooms: 2.5,
    images: [
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80',
    ],
    amenities: ['Private English garden', 'Inglenook fireplace', 'Wifi', 'Free parking', 'Kitchen', 'Patio'],
  },
];

export async function seedDatabase() {
  console.log('[Seeder] Connecting to database...');
  const conn = await connectDB();
  if (!conn || mongoose.connection.readyState !== 1) {
    throw new Error('Database is offline or unavailable for seeding.');
  }

  // 1. Ensure Demo Host Account
  const hostEmail = 'host@stayfinder.dev';
  let host = await User.findOne({ email: hostEmail });

  if (!host) {
    console.log(`[Seeder] Creating demo host (${hostEmail})...`);
    const passwordHash = await User.hashPassword('StayFinder2026!');
    host = await User.create({
      name: 'Sarah Jenkins',
      email: hostEmail,
      passwordHash,
      role: 'host',
      hostStatus: 'approved',
      avatar:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=256&q=80',
      bio: 'Superhost and architectural designer. Passionate about curating tranquil and inspiring getaways for travelers.',
    });
    console.log('[Seeder] Demo host created.');
  } else {
    if (host.hostStatus !== 'approved') {
      host.hostStatus = 'approved';
      await host.save();
    }
    console.log('[Seeder] Demo host already exists (approved).');
  }

  // 1b. Ensure Admin Account exists securely via ADMIN_EMAIL / ADMIN_PASSWORD (never hardcoded)
  const { ensureAdminAccount } = await import('../services/adminSetup.service.js');
  const adminInit = await ensureAdminAccount();
  if (adminInit.status === 'created' || adminInit.status === 'promoted') {
    console.log(`[Seeder] Admin account ${adminInit.status} (${adminInit.email}).`);
  } else if (adminInit.status === 'exists') {
    console.log('[Seeder] Admin account already exists.');
  } else {
    console.log(`[Seeder] Admin setup skipped: ${adminInit.reason}`);
  }

  // 2. Insert or Update Sample Listings (ensure images and details are refreshed)
  console.log('[Seeder] Seeding/Updating accommodations...');
  let insertedCount = 0;
  let updatedCount = 0;

  for (const item of SAMPLE_LISTINGS) {
    try {
      const existing = await Listing.findOne({ title: item.title });
      if (!existing) {
        await Listing.create({
          ...item,
          host: host._id,
        });
        insertedCount++;
        console.log(`[Seeder] + Inserted: "${item.title}"`);
      } else {
        await Listing.updateOne(
          { _id: existing._id },
          {
            $set: {
              ...item,
              host: host._id,
            },
          }
        );
        updatedCount++;
      }
    } catch (err) {
      console.error(`[Seeder] Error syncing "${item.title}":`, err.message);
    }
  }

  const { migratePendingHostStatuses } = await import('../services/hostMigration.service.js');
  await migratePendingHostStatuses();

  console.log(`[Seeder] Seeding finished. Inserted: ${insertedCount}, Updated: ${updatedCount}`);
  return { host, insertedCount, updatedCount };
}

// Auto-run if executed as CLI entry point
if (process.argv[1]?.endsWith('seed.js')) {
  seedDatabase()
    .then(async () => {
      console.log('[Seeder] Seeding process complete.');
      await disconnectDB();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seeder] Seed failed:', err.message);
      process.exit(1);
    });
}
