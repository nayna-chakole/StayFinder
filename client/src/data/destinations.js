/**
 * Curated Global Travel Destinations Catalog
 * Balanced worldwide destinations across Europe, the Americas, Asia, the Middle East, and Island Sanctuaries
 */

export const GLOBAL_DESTINATIONS = [
  {
    name: 'Paris',
    country: 'France',
    region: 'Europe',
    tag: 'Haussmannian light-filled lofts near Le Marais & the Seine',
    highlight: 'City of Lights',
    image:
      'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Tokyo',
    country: 'Japan',
    region: 'Asia',
    tag: 'Shinjuku skyline penthouses & traditional cedar ryokans in Kyoto',
    highlight: 'Modern & Zen',
    image:
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'London',
    country: 'United Kingdom',
    region: 'Europe',
    tag: 'Kensington Victorian townhouses with private courtyard gardens',
    highlight: 'Timeless Heritage',
    image:
      'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Bali',
    country: 'Indonesia',
    region: 'Asia',
    tag: 'Curved bamboo eco-villas, plunge pools & Ubud rice terraces',
    highlight: 'Tropical Haven',
    image:
      'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Aspen',
    country: 'United States',
    region: 'North America',
    tag: 'Ski-in alpine chalets, cedar saunas & snowy Colorado peaks',
    highlight: 'Winter Wonderland',
    image:
      'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Dubai',
    country: 'United Arab Emirates',
    region: 'Middle East',
    tag: 'Skyline penthouses, private plunge pools & marina terraces',
    highlight: 'Ultra Luxury',
    image:
      'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Rome',
    country: 'Italy',
    region: 'Europe',
    tag: 'Trastevere rooftop pergolas overlooking terracotta domes',
    highlight: 'Eternal City',
    image:
      'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Maldives',
    country: 'Maldives',
    region: 'Indian Ocean',
    tag: 'Overwater lagoon bungalows with direct ocean staircases',
    highlight: 'Lagoon Sanctuary',
    image:
      'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Zermatt',
    country: 'Switzerland',
    region: 'Europe',
    tag: 'Timber chalets facing the iconic Matterhorn with private hot tubs',
    highlight: 'Alpine Peak',
    image:
      'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Malibu',
    country: 'United States',
    region: 'North America',
    tag: 'Pacific Coast cliffside villas with private infinity pools',
    highlight: 'Coastal Glamour',
    image:
      'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Goa',
    country: 'India',
    region: 'Asia',
    tag: 'Restored Portuguese villas, frangipani courtyards & golden beaches',
    highlight: 'Coastal Heritage',
    image:
      'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Cotswolds',
    country: 'United Kingdom',
    region: 'Europe',
    tag: 'Honey limestone country manors, open fireplaces & rose gardens',
    highlight: 'Pastoral Countryside',
    image:
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Bangkok',
    country: 'Thailand',
    region: 'Asia',
    tag: 'Chao Phraya riverfront modernist lofts with skyline terraces',
    highlight: 'Riverside Metropole',
    image:
      'https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Singapore',
    country: 'Singapore',
    region: 'Asia',
    tag: 'Marina Bay glass sanctuaries with elevated sky pools',
    highlight: 'Garden Metropole',
    image:
      'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Istanbul',
    country: 'Turkey',
    region: 'Eurasia',
    tag: 'Bosphorus waterfront Ottoman yalı suites & marble hammams',
    highlight: 'Bosphorus Gem',
    image:
      'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Manali',
    country: 'India',
    region: 'Asia',
    tag: 'Hand-carved cedar timber chalets with Solang Valley snow peaks',
    highlight: 'Himalayan Escape',
    image:
      'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
  },
];

// Preserved aliases for backwards compatibility with any existing imports
export const INTERNATIONAL_DESTINATIONS = GLOBAL_DESTINATIONS;
export const INDIAN_DESTINATIONS = GLOBAL_DESTINATIONS.filter((d) => d.country === 'India');
