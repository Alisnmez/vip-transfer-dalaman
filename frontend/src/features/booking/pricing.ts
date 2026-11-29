// GBP catalogue: verified source fares plus owner-authorized distance estimates.
// Provenance and reproduction: docs/pricing/SOURCE_COVERAGE_2026-11-18.md.
// Prices are per vehicle, not per passenger. Round trip is exactly 2 x one way.
export const transferVehicles = [
  {
    "id": "taxi",
    "name": "PRIVATE TAXI",
    "maxPassengers": 3,
    "maxLuggage": 3
  },
  {
    "id": "vip-minivan",
    "name": "PRIVATE VIP MINIVAN",
    "maxPassengers": 5,
    "maxLuggage": 6
  },
  {
    "id": "premium-vip-minivan",
    "name": "PRIVATE PREMIUM VIP MINIVAN",
    "maxPassengers": 5,
    "maxLuggage": 6
  },
  {
    "id": "maybach",
    "name": "PRIVATE MERCEDES MAYBACH VAN",
    "maxPassengers": 5,
    "maxLuggage": 4
  },
  {
    "id": "maybach-plus",
    "name": "PRIVATE MERCEDES MAYBACH +",
    "maxPassengers": 5,
    "maxLuggage": 4
  },
  {
    "id": "minibus",
    "name": "PRIVATE MINIBUS",
    "maxPassengers": 12,
    "maxLuggage": null
  },
  {
    "id": "vip-minibus",
    "name": "PRIVATE VIP MINIBUS",
    "maxPassengers": 9,
    "maxLuggage": null
  },
  {
    "id": "vip-minibus-long",
    "name": "PRIVATE VIP MINIBUS LONG",
    "maxPassengers": 16,
    "maxLuggage": null
  },
  {
    "id": "minibus-long",
    "name": "PRIVATE MINIBUS LONG",
    "maxPassengers": 16,
    "maxLuggage": null
  }
] as const

export const transferPrices = [
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Marmaris(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Icmeler(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "taxi",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "maybach",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "minibus",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Netsel Marina",
    "vehicleId": "minibus-long",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "taxi",
    "oneWay": 45.5,
    "roundTrip": 91.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 45.5,
    "roundTrip": 91.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 55.0,
    "roundTrip": 110.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "maybach",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 77.5,
    "roundTrip": 155.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "minibus",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 104.5,
    "roundTrip": 209.0
  },
  {
    "destination": "Albatros Marina",
    "vehicleId": "minibus-long",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "taxi",
    "oneWay": 62.5,
    "roundTrip": 125.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "maybach",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 97.5,
    "roundTrip": 195.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "minibus",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 128.0,
    "roundTrip": 256.0
  },
  {
    "destination": "Yacht Marina",
    "vehicleId": "minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "taxi",
    "oneWay": 62.5,
    "roundTrip": 125.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "vip-minivan",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "maybach",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "maybach-plus",
    "oneWay": 97.5,
    "roundTrip": 195.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "minibus",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "vip-minibus",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "vip-minibus-long",
    "oneWay": 128.0,
    "roundTrip": 256.0
  },
  {
    "destination": "Cook's Club Adakoy&Adakoy Marina",
    "vehicleId": "minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "taxi",
    "oneWay": 62.5,
    "roundTrip": 125.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "vip-minivan",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "maybach",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "maybach-plus",
    "oneWay": 97.5,
    "roundTrip": 195.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "minibus",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "vip-minibus",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "vip-minibus-long",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Turunc",
    "vehicleId": "minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "taxi",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "vip-minivan",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "maybach",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "maybach-plus",
    "oneWay": 147.5,
    "roundTrip": 295.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "minibus",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "vip-minibus",
    "oneWay": 118.5,
    "roundTrip": 237.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "vip-minibus-long",
    "oneWay": 166.0,
    "roundTrip": 332.0
  },
  {
    "destination": "D Maris Bay",
    "vehicleId": "minibus-long",
    "oneWay": 118.5,
    "roundTrip": 237.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "taxi",
    "oneWay": 22.5,
    "roundTrip": 45.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "vip-minivan",
    "oneWay": 26.5,
    "roundTrip": 53.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 31.0,
    "roundTrip": 62.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "maybach",
    "oneWay": 38.0,
    "roundTrip": 76.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "maybach-plus",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "minibus",
    "oneWay": 36.0,
    "roundTrip": 72.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "vip-minibus",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "vip-minibus-long",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Sarigerme",
    "vehicleId": "minibus-long",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "taxi",
    "oneWay": 30.5,
    "roundTrip": 61.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "vip-minivan",
    "oneWay": 33.0,
    "roundTrip": 66.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 38.0,
    "roundTrip": 76.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "maybach",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "maybach-plus",
    "oneWay": 57.5,
    "roundTrip": 115.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "minibus",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "vip-minibus",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "vip-minibus-long",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Gocek",
    "vehicleId": "minibus-long",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "taxi",
    "oneWay": 25.5,
    "roundTrip": 51.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "vip-minivan",
    "oneWay": 28.5,
    "roundTrip": 57.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 38.0,
    "roundTrip": 76.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "maybach",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "maybach-plus",
    "oneWay": 57.5,
    "roundTrip": 115.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "minibus",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "vip-minibus",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "vip-minibus-long",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Dalyan",
    "vehicleId": "minibus-long",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Fethiye City Center(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "taxi",
    "oneWay": 37.5,
    "roundTrip": 75.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "vip-minivan",
    "oneWay": 38.0,
    "roundTrip": 76.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "maybach",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "maybach-plus",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "minibus",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "vip-minibus",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "vip-minibus-long",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Fethiye Liberty Fabay , Liberty Signa",
    "vehicleId": "minibus-long",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "taxi",
    "oneWay": 37.5,
    "roundTrip": 75.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "vip-minivan",
    "oneWay": 38.0,
    "roundTrip": 76.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "maybach",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "maybach-plus",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "minibus",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "vip-minibus",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "vip-minibus-long",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Fethiye Sensatori Barut Akra, XO Arnna",
    "vehicleId": "minibus-long",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "taxi",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "vip-minivan",
    "oneWay": 45.5,
    "roundTrip": 91.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 55.0,
    "roundTrip": 110.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "maybach",
    "oneWay": 76.0,
    "roundTrip": 152.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "maybach-plus",
    "oneWay": 87.5,
    "roundTrip": 175.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "minibus",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "vip-minibus",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "vip-minibus-long",
    "oneWay": 118.5,
    "roundTrip": 237.0
  },
  {
    "destination": "Oludeniz(Any Hotel)",
    "vehicleId": "minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "taxi",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "vip-minivan",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "maybach",
    "oneWay": 118.5,
    "roundTrip": 237.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "maybach-plus",
    "oneWay": 157.5,
    "roundTrip": 315.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "minibus",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "vip-minibus",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "vip-minibus-long",
    "oneWay": 199.5,
    "roundTrip": 399.0
  },
  {
    "destination": "Kalkan",
    "vehicleId": "minibus-long",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Kas",
    "vehicleId": "taxi",
    "oneWay": 90.5,
    "roundTrip": 181.0
  },
  {
    "destination": "Kas",
    "vehicleId": "vip-minivan",
    "oneWay": 90.0,
    "roundTrip": 180.0
  },
  {
    "destination": "Kas",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 123.5,
    "roundTrip": 247.0
  },
  {
    "destination": "Kas",
    "vehicleId": "maybach",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Kas",
    "vehicleId": "maybach-plus",
    "oneWay": 177.5,
    "roundTrip": 355.0
  },
  {
    "destination": "Kas",
    "vehicleId": "minibus",
    "oneWay": 166.0,
    "roundTrip": 332.0
  },
  {
    "destination": "Kas",
    "vehicleId": "vip-minibus",
    "oneWay": 209.0,
    "roundTrip": 418.0
  },
  {
    "destination": "Kas",
    "vehicleId": "vip-minibus-long",
    "oneWay": 237.5,
    "roundTrip": 475.0
  },
  {
    "destination": "Kas",
    "vehicleId": "minibus-long",
    "oneWay": 209.0,
    "roundTrip": 418.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "taxi",
    "oneWay": 40.5,
    "roundTrip": 81.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "maybach",
    "oneWay": 71.0,
    "roundTrip": 142.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "maybach-plus",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "minibus",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "vip-minibus",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "vip-minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Akyaka",
    "vehicleId": "minibus-long",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Datça",
    "vehicleId": "taxi",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Datça",
    "vehicleId": "vip-minivan",
    "oneWay": 104.5,
    "roundTrip": 209.0
  },
  {
    "destination": "Datça",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Datça",
    "vehicleId": "maybach",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Datça",
    "vehicleId": "maybach-plus",
    "oneWay": 197.5,
    "roundTrip": 395.0
  },
  {
    "destination": "Datça",
    "vehicleId": "minibus",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Datça",
    "vehicleId": "vip-minibus",
    "oneWay": 209.0,
    "roundTrip": 418.0
  },
  {
    "destination": "Datça",
    "vehicleId": "vip-minibus-long",
    "oneWay": 285.0,
    "roundTrip": 570.0
  },
  {
    "destination": "Datça",
    "vehicleId": "minibus-long",
    "oneWay": 209.0,
    "roundTrip": 418.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "taxi",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "vip-minivan",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "maybach",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "maybach-plus",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "minibus",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "vip-minibus",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "vip-minibus-long",
    "oneWay": 237.5,
    "roundTrip": 475.0
  },
  {
    "destination": "Bozburun / Sogut",
    "vehicleId": "minibus-long",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "taxi",
    "oneWay": 77.5,
    "roundTrip": 155.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "vip-minivan",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 109.0,
    "roundTrip": 218.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "maybach",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "maybach-plus",
    "oneWay": 162.5,
    "roundTrip": 325.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "minibus",
    "oneWay": 109.0,
    "roundTrip": 218.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "vip-minibus",
    "oneWay": 161.5,
    "roundTrip": 323.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "vip-minibus-long",
    "oneWay": 232.5,
    "roundTrip": 465.0
  },
  {
    "destination": "Selimiye",
    "vehicleId": "minibus-long",
    "oneWay": 161.5,
    "roundTrip": 323.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "taxi",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "vip-minivan",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "maybach",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "maybach-plus",
    "oneWay": 137.5,
    "roundTrip": 275.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "minibus",
    "oneWay": 123.5,
    "roundTrip": 247.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "vip-minibus",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "vip-minibus-long",
    "oneWay": 213.5,
    "roundTrip": 427.0
  },
  {
    "destination": "Angels Marmaris Hotel",
    "vehicleId": "minibus-long",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "taxi",
    "oneWay": 47.5,
    "roundTrip": 95.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "maybach",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "maybach-plus",
    "oneWay": 107.5,
    "roundTrip": 215.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "minibus",
    "oneWay": 80.5,
    "roundTrip": 161.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "vip-minibus",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "vip-minibus-long",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Fethiye Kayakoy",
    "vehicleId": "minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "taxi",
    "oneWay": 92.5,
    "roundTrip": 185.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "vip-minivan",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "maybach",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "maybach-plus",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "minibus",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "vip-minibus",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "vip-minibus-long",
    "oneWay": 199.5,
    "roundTrip": 399.0
  },
  {
    "destination": "Kabak",
    "vehicleId": "minibus-long",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "taxi",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "vip-minivan",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 104.5,
    "roundTrip": 209.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "maybach",
    "oneWay": 133.0,
    "roundTrip": 266.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "maybach-plus",
    "oneWay": 157.5,
    "roundTrip": 315.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "minibus",
    "oneWay": 133.0,
    "roundTrip": 266.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "vip-minibus",
    "oneWay": 161.5,
    "roundTrip": 323.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "vip-minibus-long",
    "oneWay": 190.0,
    "roundTrip": 380.0
  },
  {
    "destination": "Faralya",
    "vehicleId": "minibus-long",
    "oneWay": 161.5,
    "roundTrip": 323.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "taxi",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "vip-minivan",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "maybach",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "maybach-plus",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "minibus",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "vip-minibus",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "vip-minibus-long",
    "oneWay": 237.5,
    "roundTrip": 475.0
  },
  {
    "destination": "Bozburun",
    "vehicleId": "minibus-long",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "taxi",
    "oneWay": 82.5,
    "roundTrip": 165.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "vip-minivan",
    "oneWay": 85.5,
    "roundTrip": 171.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "maybach",
    "oneWay": 152.0,
    "roundTrip": 304.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "maybach-plus",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "minibus",
    "oneWay": 114.0,
    "roundTrip": 228.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "vip-minibus",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "vip-minibus-long",
    "oneWay": 237.5,
    "roundTrip": 475.0
  },
  {
    "destination": "Sogut",
    "vehicleId": "minibus-long",
    "oneWay": 171.0,
    "roundTrip": 342.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "taxi",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "vip-minivan",
    "oneWay": 42.5,
    "roundTrip": 85.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 52.0,
    "roundTrip": 104.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "maybach",
    "oneWay": 61.5,
    "roundTrip": 123.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "maybach-plus",
    "oneWay": 72.5,
    "roundTrip": 145.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "minibus",
    "oneWay": 66.5,
    "roundTrip": 133.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "vip-minibus",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "vip-minibus-long",
    "oneWay": 95.0,
    "roundTrip": 190.0
  },
  {
    "destination": "Marmaris Cruise Port",
    "vehicleId": "minibus-long",
    "oneWay": 78.5,
    "roundTrip": 157.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "taxi",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "taxi",
    "oneWay": 70.0,
    "roundTrip": 140.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "taxi",
    "oneWay": 60.0,
    "roundTrip": 120.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "taxi",
    "oneWay": 147.5,
    "roundTrip": 295.0
  },
  {
    "destination": "Lara",
    "vehicleId": "taxi",
    "oneWay": 160.0,
    "roundTrip": 320.0
  },
  {
    "destination": "Belek",
    "vehicleId": "taxi",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Side",
    "vehicleId": "taxi",
    "oneWay": 192.5,
    "roundTrip": 385.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "taxi",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "taxi",
    "oneWay": 170.0,
    "roundTrip": 340.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "taxi",
    "oneWay": 197.5,
    "roundTrip": 395.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "taxi",
    "oneWay": 145.0,
    "roundTrip": 290.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "taxi",
    "oneWay": 237.5,
    "roundTrip": 475.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "taxi",
    "oneWay": 215.0,
    "roundTrip": 430.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "taxi",
    "oneWay": 165.0,
    "roundTrip": 330.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "taxi",
    "oneWay": 242.5,
    "roundTrip": 485.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "taxi",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "taxi",
    "oneWay": 132.5,
    "roundTrip": 265.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "taxi",
    "oneWay": 112.5,
    "roundTrip": 225.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "taxi",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "taxi",
    "oneWay": 137.5,
    "roundTrip": 275.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "taxi",
    "oneWay": 120.0,
    "roundTrip": 240.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "taxi",
    "oneWay": 125.0,
    "roundTrip": 250.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "taxi",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Torba",
    "vehicleId": "taxi",
    "oneWay": 127.5,
    "roundTrip": 255.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "taxi",
    "oneWay": 135.0,
    "roundTrip": 270.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "taxi",
    "oneWay": 135.0,
    "roundTrip": 270.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "taxi",
    "oneWay": 140.0,
    "roundTrip": 280.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "taxi",
    "oneWay": 127.5,
    "roundTrip": 255.0
  },
  {
    "destination": "Oren",
    "vehicleId": "taxi",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "taxi",
    "oneWay": 157.5,
    "roundTrip": 315.0
  },
  {
    "destination": "Didim",
    "vehicleId": "taxi",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "vip-minivan",
    "oneWay": 75.0,
    "roundTrip": 150.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "vip-minivan",
    "oneWay": 75.0,
    "roundTrip": 150.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "vip-minivan",
    "oneWay": 65.0,
    "roundTrip": 130.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "vip-minivan",
    "oneWay": 155.0,
    "roundTrip": 310.0
  },
  {
    "destination": "Lara",
    "vehicleId": "vip-minivan",
    "oneWay": 167.5,
    "roundTrip": 335.0
  },
  {
    "destination": "Belek",
    "vehicleId": "vip-minivan",
    "oneWay": 182.5,
    "roundTrip": 365.0
  },
  {
    "destination": "Side",
    "vehicleId": "vip-minivan",
    "oneWay": 202.5,
    "roundTrip": 405.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "vip-minivan",
    "oneWay": 187.5,
    "roundTrip": 375.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "vip-minivan",
    "oneWay": 180.0,
    "roundTrip": 360.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "vip-minivan",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "vip-minivan",
    "oneWay": 152.5,
    "roundTrip": 305.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "vip-minivan",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "vip-minivan",
    "oneWay": 225.0,
    "roundTrip": 450.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "vip-minivan",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "vip-minivan",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "vip-minivan",
    "oneWay": 157.5,
    "roundTrip": 315.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "vip-minivan",
    "oneWay": 140.0,
    "roundTrip": 280.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "vip-minivan",
    "oneWay": 117.5,
    "roundTrip": 235.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "vip-minivan",
    "oneWay": 137.5,
    "roundTrip": 275.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "vip-minivan",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "vip-minivan",
    "oneWay": 125.0,
    "roundTrip": 250.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "vip-minivan",
    "oneWay": 132.5,
    "roundTrip": 265.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "vip-minivan",
    "oneWay": 137.5,
    "roundTrip": 275.0
  },
  {
    "destination": "Torba",
    "vehicleId": "vip-minivan",
    "oneWay": 132.5,
    "roundTrip": 265.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "vip-minivan",
    "oneWay": 142.5,
    "roundTrip": 285.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "vip-minivan",
    "oneWay": 140.0,
    "roundTrip": 280.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "vip-minivan",
    "oneWay": 147.5,
    "roundTrip": 295.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "vip-minivan",
    "oneWay": 135.0,
    "roundTrip": 270.0
  },
  {
    "destination": "Oren",
    "vehicleId": "vip-minivan",
    "oneWay": 135.0,
    "roundTrip": 270.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "vip-minivan",
    "oneWay": 167.5,
    "roundTrip": 335.0
  },
  {
    "destination": "Didim",
    "vehicleId": "vip-minivan",
    "oneWay": 150.0,
    "roundTrip": 300.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 87.5,
    "roundTrip": 175.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 87.5,
    "roundTrip": 175.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 75.0,
    "roundTrip": 150.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 227.5,
    "roundTrip": 455.0
  },
  {
    "destination": "Lara",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 245.0,
    "roundTrip": 490.0
  },
  {
    "destination": "Belek",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 267.5,
    "roundTrip": 535.0
  },
  {
    "destination": "Side",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 295.0,
    "roundTrip": 590.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 262.5,
    "roundTrip": 525.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 305.0,
    "roundTrip": 610.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 225.0,
    "roundTrip": 450.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 365.0,
    "roundTrip": 730.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 330.0,
    "roundTrip": 660.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 372.5,
    "roundTrip": 745.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 230.0,
    "roundTrip": 460.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 205.0,
    "roundTrip": 410.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 170.0,
    "roundTrip": 340.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 200.0,
    "roundTrip": 400.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 210.0,
    "roundTrip": 420.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 182.5,
    "roundTrip": 365.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 192.5,
    "roundTrip": 385.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 200.0,
    "roundTrip": 400.0
  },
  {
    "destination": "Torba",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 195.0,
    "roundTrip": 390.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 205.0,
    "roundTrip": 410.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 215.0,
    "roundTrip": 430.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 197.5,
    "roundTrip": 395.0
  },
  {
    "destination": "Oren",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 197.5,
    "roundTrip": 395.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 242.5,
    "roundTrip": 485.0
  },
  {
    "destination": "Didim",
    "vehicleId": "premium-vip-minivan",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "maybach",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "maybach",
    "oneWay": 102.5,
    "roundTrip": 205.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "maybach",
    "oneWay": 87.5,
    "roundTrip": 175.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "maybach",
    "oneWay": 257.5,
    "roundTrip": 515.0
  },
  {
    "destination": "Lara",
    "vehicleId": "maybach",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Belek",
    "vehicleId": "maybach",
    "oneWay": 300.0,
    "roundTrip": 600.0
  },
  {
    "destination": "Side",
    "vehicleId": "maybach",
    "oneWay": 332.5,
    "roundTrip": 665.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "maybach",
    "oneWay": 310.0,
    "roundTrip": 620.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "maybach",
    "oneWay": 295.0,
    "roundTrip": 590.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "maybach",
    "oneWay": 342.5,
    "roundTrip": 685.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "maybach",
    "oneWay": 252.5,
    "roundTrip": 505.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "maybach",
    "oneWay": 412.5,
    "roundTrip": 825.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "maybach",
    "oneWay": 372.5,
    "roundTrip": 745.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "maybach",
    "oneWay": 285.0,
    "roundTrip": 570.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "maybach",
    "oneWay": 420.0,
    "roundTrip": 840.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "maybach",
    "oneWay": 260.0,
    "roundTrip": 520.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "maybach",
    "oneWay": 230.0,
    "roundTrip": 460.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "maybach",
    "oneWay": 192.5,
    "roundTrip": 385.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "maybach",
    "oneWay": 225.0,
    "roundTrip": 450.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "maybach",
    "oneWay": 235.0,
    "roundTrip": 470.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "maybach",
    "oneWay": 207.5,
    "roundTrip": 415.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "maybach",
    "oneWay": 215.0,
    "roundTrip": 430.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "maybach",
    "oneWay": 225.0,
    "roundTrip": 450.0
  },
  {
    "destination": "Torba",
    "vehicleId": "maybach",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "maybach",
    "oneWay": 235.0,
    "roundTrip": 470.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "maybach",
    "oneWay": 232.5,
    "roundTrip": 465.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "maybach",
    "oneWay": 242.5,
    "roundTrip": 485.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "maybach",
    "oneWay": 222.5,
    "roundTrip": 445.0
  },
  {
    "destination": "Oren",
    "vehicleId": "maybach",
    "oneWay": 222.5,
    "roundTrip": 445.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "maybach",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Didim",
    "vehicleId": "maybach",
    "oneWay": 247.5,
    "roundTrip": 495.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "maybach-plus",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "maybach-plus",
    "oneWay": 130.0,
    "roundTrip": 260.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "maybach-plus",
    "oneWay": 107.5,
    "roundTrip": 215.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "maybach-plus",
    "oneWay": 285.0,
    "roundTrip": 570.0
  },
  {
    "destination": "Lara",
    "vehicleId": "maybach-plus",
    "oneWay": 307.5,
    "roundTrip": 615.0
  },
  {
    "destination": "Belek",
    "vehicleId": "maybach-plus",
    "oneWay": 332.5,
    "roundTrip": 665.0
  },
  {
    "destination": "Side",
    "vehicleId": "maybach-plus",
    "oneWay": 370.0,
    "roundTrip": 740.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "maybach-plus",
    "oneWay": 345.0,
    "roundTrip": 690.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "maybach-plus",
    "oneWay": 327.5,
    "roundTrip": 655.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "maybach-plus",
    "oneWay": 380.0,
    "roundTrip": 760.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "maybach-plus",
    "oneWay": 280.0,
    "roundTrip": 560.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "maybach-plus",
    "oneWay": 460.0,
    "roundTrip": 920.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "maybach-plus",
    "oneWay": 412.5,
    "roundTrip": 825.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "maybach-plus",
    "oneWay": 317.5,
    "roundTrip": 635.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "maybach-plus",
    "oneWay": 465.0,
    "roundTrip": 930.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "maybach-plus",
    "oneWay": 290.0,
    "roundTrip": 580.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "maybach-plus",
    "oneWay": 255.0,
    "roundTrip": 510.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "maybach-plus",
    "oneWay": 215.0,
    "roundTrip": 430.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "maybach-plus",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "maybach-plus",
    "oneWay": 262.5,
    "roundTrip": 525.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "maybach-plus",
    "oneWay": 230.0,
    "roundTrip": 460.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "maybach-plus",
    "oneWay": 240.0,
    "roundTrip": 480.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "maybach-plus",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Torba",
    "vehicleId": "maybach-plus",
    "oneWay": 242.5,
    "roundTrip": 485.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "maybach-plus",
    "oneWay": 260.0,
    "roundTrip": 520.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "maybach-plus",
    "oneWay": 257.5,
    "roundTrip": 515.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "maybach-plus",
    "oneWay": 267.5,
    "roundTrip": 535.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "maybach-plus",
    "oneWay": 247.5,
    "roundTrip": 495.0
  },
  {
    "destination": "Oren",
    "vehicleId": "maybach-plus",
    "oneWay": 247.5,
    "roundTrip": 495.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "maybach-plus",
    "oneWay": 305.0,
    "roundTrip": 610.0
  },
  {
    "destination": "Didim",
    "vehicleId": "maybach-plus",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "minibus",
    "oneWay": 117.5,
    "roundTrip": 235.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "minibus",
    "oneWay": 117.5,
    "roundTrip": 235.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "minibus",
    "oneWay": 92.5,
    "roundTrip": 185.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "minibus",
    "oneWay": 250.0,
    "roundTrip": 500.0
  },
  {
    "destination": "Lara",
    "vehicleId": "minibus",
    "oneWay": 267.5,
    "roundTrip": 535.0
  },
  {
    "destination": "Belek",
    "vehicleId": "minibus",
    "oneWay": 292.5,
    "roundTrip": 585.0
  },
  {
    "destination": "Side",
    "vehicleId": "minibus",
    "oneWay": 322.5,
    "roundTrip": 645.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "minibus",
    "oneWay": 300.0,
    "roundTrip": 600.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "minibus",
    "oneWay": 287.5,
    "roundTrip": 575.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "minibus",
    "oneWay": 332.5,
    "roundTrip": 665.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "minibus",
    "oneWay": 245.0,
    "roundTrip": 490.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "minibus",
    "oneWay": 400.0,
    "roundTrip": 800.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "minibus",
    "oneWay": 362.5,
    "roundTrip": 725.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "minibus",
    "oneWay": 277.5,
    "roundTrip": 555.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "minibus",
    "oneWay": 407.5,
    "roundTrip": 815.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "minibus",
    "oneWay": 252.5,
    "roundTrip": 505.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "minibus",
    "oneWay": 222.5,
    "roundTrip": 445.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "minibus",
    "oneWay": 187.5,
    "roundTrip": 375.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "minibus",
    "oneWay": 217.5,
    "roundTrip": 435.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "minibus",
    "oneWay": 230.0,
    "roundTrip": 460.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "minibus",
    "oneWay": 200.0,
    "roundTrip": 400.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "minibus",
    "oneWay": 210.0,
    "roundTrip": 420.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "minibus",
    "oneWay": 220.0,
    "roundTrip": 440.0
  },
  {
    "destination": "Torba",
    "vehicleId": "minibus",
    "oneWay": 212.5,
    "roundTrip": 425.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "minibus",
    "oneWay": 227.5,
    "roundTrip": 455.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "minibus",
    "oneWay": 225.0,
    "roundTrip": 450.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "minibus",
    "oneWay": 235.0,
    "roundTrip": 470.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "minibus",
    "oneWay": 215.0,
    "roundTrip": 430.0
  },
  {
    "destination": "Oren",
    "vehicleId": "minibus",
    "oneWay": 217.5,
    "roundTrip": 435.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "minibus",
    "oneWay": 267.5,
    "roundTrip": 535.0
  },
  {
    "destination": "Didim",
    "vehicleId": "minibus",
    "oneWay": 240.0,
    "roundTrip": 480.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "vip-minibus",
    "oneWay": 137.5,
    "roundTrip": 275.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "vip-minibus",
    "oneWay": 137.5,
    "roundTrip": 275.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "vip-minibus",
    "oneWay": 107.5,
    "roundTrip": 215.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "vip-minibus",
    "oneWay": 315.0,
    "roundTrip": 630.0
  },
  {
    "destination": "Lara",
    "vehicleId": "vip-minibus",
    "oneWay": 337.5,
    "roundTrip": 675.0
  },
  {
    "destination": "Belek",
    "vehicleId": "vip-minibus",
    "oneWay": 367.5,
    "roundTrip": 735.0
  },
  {
    "destination": "Side",
    "vehicleId": "vip-minibus",
    "oneWay": 407.5,
    "roundTrip": 815.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "vip-minibus",
    "oneWay": 380.0,
    "roundTrip": 760.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "vip-minibus",
    "oneWay": 360.0,
    "roundTrip": 720.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "vip-minibus",
    "oneWay": 420.0,
    "roundTrip": 840.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "vip-minibus",
    "oneWay": 310.0,
    "roundTrip": 620.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "vip-minibus",
    "oneWay": 505.0,
    "roundTrip": 1010.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "vip-minibus",
    "oneWay": 455.0,
    "roundTrip": 910.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "vip-minibus",
    "oneWay": 350.0,
    "roundTrip": 700.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "vip-minibus",
    "oneWay": 512.5,
    "roundTrip": 1025.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "vip-minibus",
    "oneWay": 317.5,
    "roundTrip": 635.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "vip-minibus",
    "oneWay": 280.0,
    "roundTrip": 560.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "vip-minibus",
    "oneWay": 235.0,
    "roundTrip": 470.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "vip-minibus",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "vip-minibus",
    "oneWay": 290.0,
    "roundTrip": 580.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "vip-minibus",
    "oneWay": 252.5,
    "roundTrip": 505.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "vip-minibus",
    "oneWay": 265.0,
    "roundTrip": 530.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "vip-minibus",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Torba",
    "vehicleId": "vip-minibus",
    "oneWay": 267.5,
    "roundTrip": 535.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "vip-minibus",
    "oneWay": 287.5,
    "roundTrip": 575.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "vip-minibus",
    "oneWay": 282.5,
    "roundTrip": 565.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "vip-minibus",
    "oneWay": 295.0,
    "roundTrip": 590.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "vip-minibus",
    "oneWay": 272.5,
    "roundTrip": 545.0
  },
  {
    "destination": "Oren",
    "vehicleId": "vip-minibus",
    "oneWay": 272.5,
    "roundTrip": 545.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "vip-minibus",
    "oneWay": 335.0,
    "roundTrip": 670.0
  },
  {
    "destination": "Didim",
    "vehicleId": "vip-minibus",
    "oneWay": 302.5,
    "roundTrip": 605.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "vip-minibus-long",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "vip-minibus-long",
    "oneWay": 172.5,
    "roundTrip": 345.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "vip-minibus-long",
    "oneWay": 147.5,
    "roundTrip": 295.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "vip-minibus-long",
    "oneWay": 430.0,
    "roundTrip": 860.0
  },
  {
    "destination": "Lara",
    "vehicleId": "vip-minibus-long",
    "oneWay": 462.5,
    "roundTrip": 925.0
  },
  {
    "destination": "Belek",
    "vehicleId": "vip-minibus-long",
    "oneWay": 502.5,
    "roundTrip": 1005.0
  },
  {
    "destination": "Side",
    "vehicleId": "vip-minibus-long",
    "oneWay": 555.0,
    "roundTrip": 1110.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "vip-minibus-long",
    "oneWay": 517.5,
    "roundTrip": 1035.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "vip-minibus-long",
    "oneWay": 492.5,
    "roundTrip": 985.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "vip-minibus-long",
    "oneWay": 572.5,
    "roundTrip": 1145.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "vip-minibus-long",
    "oneWay": 422.5,
    "roundTrip": 845.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "vip-minibus-long",
    "oneWay": 690.0,
    "roundTrip": 1380.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 622.5,
    "roundTrip": 1245.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "vip-minibus-long",
    "oneWay": 477.5,
    "roundTrip": 955.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 702.5,
    "roundTrip": 1405.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 435.0,
    "roundTrip": 870.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "vip-minibus-long",
    "oneWay": 385.0,
    "roundTrip": 770.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "vip-minibus-long",
    "oneWay": 322.5,
    "roundTrip": 645.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "vip-minibus-long",
    "oneWay": 375.0,
    "roundTrip": 750.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "vip-minibus-long",
    "oneWay": 395.0,
    "roundTrip": 790.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "vip-minibus-long",
    "oneWay": 345.0,
    "roundTrip": 690.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "vip-minibus-long",
    "oneWay": 362.5,
    "roundTrip": 725.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "vip-minibus-long",
    "oneWay": 377.5,
    "roundTrip": 755.0
  },
  {
    "destination": "Torba",
    "vehicleId": "vip-minibus-long",
    "oneWay": 365.0,
    "roundTrip": 730.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "vip-minibus-long",
    "oneWay": 392.5,
    "roundTrip": 785.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "vip-minibus-long",
    "oneWay": 387.5,
    "roundTrip": 775.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "vip-minibus-long",
    "oneWay": 405.0,
    "roundTrip": 810.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "vip-minibus-long",
    "oneWay": 372.5,
    "roundTrip": 745.0
  },
  {
    "destination": "Oren",
    "vehicleId": "vip-minibus-long",
    "oneWay": 372.5,
    "roundTrip": 745.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "vip-minibus-long",
    "oneWay": 457.5,
    "roundTrip": 915.0
  },
  {
    "destination": "Didim",
    "vehicleId": "vip-minibus-long",
    "oneWay": 415.0,
    "roundTrip": 830.0
  },
  {
    "destination": "Turunc Kumlubuk",
    "vehicleId": "minibus-long",
    "oneWay": 132.5,
    "roundTrip": 265.0
  },
  {
    "destination": "Orhaniye",
    "vehicleId": "minibus-long",
    "oneWay": 132.5,
    "roundTrip": 265.0
  },
  {
    "destination": "Marmaris Hisaronu",
    "vehicleId": "minibus-long",
    "oneWay": 97.5,
    "roundTrip": 195.0
  },
  {
    "destination": "Antalya City Center",
    "vehicleId": "minibus-long",
    "oneWay": 315.0,
    "roundTrip": 630.0
  },
  {
    "destination": "Lara",
    "vehicleId": "minibus-long",
    "oneWay": 337.5,
    "roundTrip": 675.0
  },
  {
    "destination": "Belek",
    "vehicleId": "minibus-long",
    "oneWay": 367.5,
    "roundTrip": 735.0
  },
  {
    "destination": "Side",
    "vehicleId": "minibus-long",
    "oneWay": 407.5,
    "roundTrip": 815.0
  },
  {
    "destination": "Kemer",
    "vehicleId": "minibus-long",
    "oneWay": 380.0,
    "roundTrip": 760.0
  },
  {
    "destination": "Kundu",
    "vehicleId": "minibus-long",
    "oneWay": 360.0,
    "roundTrip": 720.0
  },
  {
    "destination": "Manavgat",
    "vehicleId": "minibus-long",
    "oneWay": 420.0,
    "roundTrip": 840.0
  },
  {
    "destination": "Muratpasa",
    "vehicleId": "minibus-long",
    "oneWay": 310.0,
    "roundTrip": 620.0
  },
  {
    "destination": "Alanya",
    "vehicleId": "minibus-long",
    "oneWay": 505.0,
    "roundTrip": 1010.0
  },
  {
    "destination": "Avsallar",
    "vehicleId": "minibus-long",
    "oneWay": 455.0,
    "roundTrip": 910.0
  },
  {
    "destination": "Konyaalti",
    "vehicleId": "minibus-long",
    "oneWay": 350.0,
    "roundTrip": 700.0
  },
  {
    "destination": "Mahmutlar",
    "vehicleId": "minibus-long",
    "oneWay": 512.5,
    "roundTrip": 1025.0
  },
  {
    "destination": "Akyarlar",
    "vehicleId": "minibus-long",
    "oneWay": 317.5,
    "roundTrip": 635.0
  },
  {
    "destination": "Bitez",
    "vehicleId": "minibus-long",
    "oneWay": 280.0,
    "roundTrip": 560.0
  },
  {
    "destination": "Gulluk",
    "vehicleId": "minibus-long",
    "oneWay": 235.0,
    "roundTrip": 470.0
  },
  {
    "destination": "Gumbet",
    "vehicleId": "minibus-long",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Gundogan",
    "vehicleId": "minibus-long",
    "oneWay": 290.0,
    "roundTrip": 580.0
  },
  {
    "destination": "Güvercinlik",
    "vehicleId": "minibus-long",
    "oneWay": 252.5,
    "roundTrip": 505.0
  },
  {
    "destination": "Kaynar",
    "vehicleId": "minibus-long",
    "oneWay": 265.0,
    "roundTrip": 530.0
  },
  {
    "destination": "Konacik",
    "vehicleId": "minibus-long",
    "oneWay": 275.0,
    "roundTrip": 550.0
  },
  {
    "destination": "Torba",
    "vehicleId": "minibus-long",
    "oneWay": 267.5,
    "roundTrip": 535.0
  },
  {
    "destination": "Turgutreis",
    "vehicleId": "minibus-long",
    "oneWay": 287.5,
    "roundTrip": 575.0
  },
  {
    "destination": "Turkbuku",
    "vehicleId": "minibus-long",
    "oneWay": 282.5,
    "roundTrip": 565.0
  },
  {
    "destination": "Yalikavak",
    "vehicleId": "minibus-long",
    "oneWay": 295.0,
    "roundTrip": 590.0
  },
  {
    "destination": "Yaliciftlik",
    "vehicleId": "minibus-long",
    "oneWay": 272.5,
    "roundTrip": 545.0
  },
  {
    "destination": "Oren",
    "vehicleId": "minibus-long",
    "oneWay": 272.5,
    "roundTrip": 545.0
  },
  {
    "destination": "Kusadasi",
    "vehicleId": "minibus-long",
    "oneWay": 335.0,
    "roundTrip": 670.0
  },
  {
    "destination": "Didim",
    "vehicleId": "minibus-long",
    "oneWay": 302.5,
    "roundTrip": 605.0
  }
]

export function findTransferPrice(destination: string, vehicleId: string, tripType: 'one-way' | 'round-trip') {
  const price = transferPrices.find((item) => item.destination === destination && item.vehicleId === vehicleId)
  return price ? (tripType === 'one-way' ? price.oneWay : price.oneWay * 2) : null
}
