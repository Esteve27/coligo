export type AirportCity = {
  cityFr: string;
  cityEn: string;
  airportCode: string;
  airportName: string;
};

export type SupportedCountry = {
  code: string;
  countryFr: string;
  countryEn: string;
  cities: AirportCity[];
};

export const supportedLocations: SupportedCountry[] = [
  {
    code: 'CA',
    countryFr: 'Canada',
    countryEn: 'Canada',
    cities: [
      {
        cityFr: 'Montréal',
        cityEn: 'Montreal',
        airportCode: 'YUL',
        airportName: 'Montréal-Trudeau',
      },
      {
        cityFr: 'Toronto',
        cityEn: 'Toronto',
        airportCode: 'YYZ',
        airportName: 'Toronto Pearson',
      },
      {
        cityFr: 'Québec',
        cityEn: 'Quebec City',
        airportCode: 'YQB',
        airportName: 'Québec Jean-Lesage',
      },
      {
        cityFr: 'Ottawa',
        cityEn: 'Ottawa',
        airportCode: 'YOW',
        airportName: 'Ottawa International',
      },
      {
        cityFr: 'Vancouver',
        cityEn: 'Vancouver',
        airportCode: 'YVR',
        airportName: 'Vancouver International',
      },
      {
        cityFr: 'Calgary',
        cityEn: 'Calgary',
        airportCode: 'YYC',
        airportName: 'Calgary International',
      },
    ],
  },
  {
    code: 'FR',
    countryFr: 'France',
    countryEn: 'France',
    cities: [
      {
        cityFr: 'Paris',
        cityEn: 'Paris',
        airportCode: 'CDG',
        airportName: 'Paris Charles-de-Gaulle',
      },
      {
        cityFr: 'Paris',
        cityEn: 'Paris',
        airportCode: 'ORY',
        airportName: 'Paris Orly',
      },
      {
        cityFr: 'Lyon',
        cityEn: 'Lyon',
        airportCode: 'LYS',
        airportName: 'Lyon-Saint-Exupéry',
      },
      {
        cityFr: 'Marseille',
        cityEn: 'Marseille',
        airportCode: 'MRS',
        airportName: 'Marseille Provence',
      },
      {
        cityFr: 'Toulouse',
        cityEn: 'Toulouse',
        airportCode: 'TLS',
        airportName: 'Toulouse-Blagnac',
      },
      {
        cityFr: 'Nice',
        cityEn: 'Nice',
        airportCode: 'NCE',
        airportName: 'Nice Côte d’Azur',
      },
      {
        cityFr: 'Bordeaux',
        cityEn: 'Bordeaux',
        airportCode: 'BOD',
        airportName: 'Bordeaux-Mérignac',
      },
      {
        cityFr: 'Nantes',
        cityEn: 'Nantes',
        airportCode: 'NTE',
        airportName: 'Nantes Atlantique',
      },
    ],
  },
  {
    code: 'BE',
    countryFr: 'Belgique',
    countryEn: 'Belgium',
    cities: [
      {
        cityFr: 'Bruxelles',
        cityEn: 'Brussels',
        airportCode: 'BRU',
        airportName: 'Brussels Airport',
      },
      {
        cityFr: 'Charleroi',
        cityEn: 'Charleroi',
        airportCode: 'CRL',
        airportName: 'Brussels South Charleroi',
      },
      {
        cityFr: 'Liège',
        cityEn: 'Liège',
        airportCode: 'LGG',
        airportName: 'Liège Airport',
      },
      {
        cityFr: 'Anvers',
        cityEn: 'Antwerp',
        airportCode: 'ANR',
        airportName: 'Antwerp International',
      },
      {
        cityFr: 'Ostende',
        cityEn: 'Ostend',
        airportCode: 'OST',
        airportName: 'Ostend-Bruges',
      },
    ],
  },
  {
    code: 'BJ',
    countryFr: 'Bénin',
    countryEn: 'Benin',
    cities: [
      {
        cityFr: 'Cotonou',
        cityEn: 'Cotonou',
        airportCode: 'COO',
        airportName: 'Cotonou Cadjehoun',
      },
      {
        cityFr: 'Parakou',
        cityEn: 'Parakou',
        airportCode: 'PKO',
        airportName: 'Parakou Airport',
      },
    ],
  },
  {
    code: 'SN',
    countryFr: 'Sénégal',
    countryEn: 'Senegal',
    cities: [
      {
        cityFr: 'Dakar',
        cityEn: 'Dakar',
        airportCode: 'DSS',
        airportName: 'Blaise Diagne',
      },
      {
        cityFr: 'Cap Skirring',
        cityEn: 'Cap Skirring',
        airportCode: 'CSK',
        airportName: 'Cap Skirring Airport',
      },
      {
        cityFr: 'Ziguinchor',
        cityEn: 'Ziguinchor',
        airportCode: 'ZIG',
        airportName: 'Ziguinchor Airport',
      },
      {
        cityFr: 'Saint-Louis',
        cityEn: 'Saint-Louis',
        airportCode: 'XLS',
        airportName: 'Saint-Louis Airport',
      },
    ],
  },
  {
    code: 'CM',
    countryFr: 'Cameroun',
    countryEn: 'Cameroon',
    cities: [
      {
        cityFr: 'Douala',
        cityEn: 'Douala',
        airportCode: 'DLA',
        airportName: 'Douala International',
      },
      {
        cityFr: 'Yaoundé',
        cityEn: 'Yaoundé',
        airportCode: 'NSI',
        airportName: 'Yaoundé Nsimalen',
      },
      {
        cityFr: 'Garoua',
        cityEn: 'Garoua',
        airportCode: 'GOU',
        airportName: 'Garoua International',
      },
      {
        cityFr: 'Maroua',
        cityEn: 'Maroua',
        airportCode: 'MVR',
        airportName: 'Salak Airport',
      },
      {
        cityFr: 'Ngaoundéré',
        cityEn: 'Ngaoundéré',
        airportCode: 'NGE',
        airportName: 'Ngaoundéré Airport',
      },
      {
        cityFr: 'Bafoussam',
        cityEn: 'Bafoussam',
        airportCode: 'BFX',
        airportName: 'Bafoussam Airport',
      },
    ],
  },
  {
    code: 'CI',
    countryFr: 'Côte d’Ivoire',
    countryEn: 'Ivory Coast',
    cities: [
      {
        cityFr: 'Abidjan',
        cityEn: 'Abidjan',
        airportCode: 'ABJ',
        airportName: 'Félix-Houphouët-Boigny',
      },
      {
        cityFr: 'Bouaké',
        cityEn: 'Bouaké',
        airportCode: 'BYK',
        airportName: 'Bouaké Airport',
      },
      {
        cityFr: 'San Pedro',
        cityEn: 'San Pedro',
        airportCode: 'SPY',
        airportName: 'San Pedro Airport',
      },
      {
        cityFr: 'Korhogo',
        cityEn: 'Korhogo',
        airportCode: 'HGO',
        airportName: 'Korhogo Airport',
      },
      {
        cityFr: 'Yamoussoukro',
        cityEn: 'Yamoussoukro',
        airportCode: 'ASK',
        airportName: 'Yamoussoukro Airport',
      },
      {
        cityFr: 'Man',
        cityEn: 'Man',
        airportCode: 'MJC',
        airportName: 'Man Airport',
      },
    ],
  },
  {
    code: 'ML',
    countryFr: 'Mali',
    countryEn: 'Mali',
    cities: [
      { cityFr: 'Bamako', cityEn: 'Bamako', airportCode: 'BKO', airportName: 'Modibo Keïta' },
      { cityFr: 'Kayes', cityEn: 'Kayes', airportCode: 'KYS', airportName: 'Kayes Dag Dag' },
      { cityFr: 'Mopti', cityEn: 'Mopti', airportCode: 'MZI', airportName: 'Mopti Ambodedjo' },
      { cityFr: 'Gao', cityEn: 'Gao', airportCode: 'GAQ', airportName: 'Gao Airport' },
      { cityFr: 'Tombouctou', cityEn: 'Timbuktu', airportCode: 'TOM', airportName: 'Timbuktu Airport' },
    ],
  },
  {
    code: 'TG',
    countryFr: 'Togo',
    countryEn: 'Togo',
    cities: [
      { cityFr: 'Lomé', cityEn: 'Lomé', airportCode: 'LFW', airportName: 'Gnassingbé Eyadéma' },
      { cityFr: 'Niamtougou', cityEn: 'Niamtougou', airportCode: 'LRL', airportName: 'Niamtougou International' },
    ],
  },
  {
    code: 'BF',
    countryFr: 'Burkina Faso',
    countryEn: 'Burkina Faso',
    cities: [
      { cityFr: 'Ouagadougou', cityEn: 'Ouagadougou', airportCode: 'OUA', airportName: 'Thomas Sankara' },
      { cityFr: 'Bobo-Dioulasso', cityEn: 'Bobo-Dioulasso', airportCode: 'BOY', airportName: 'Bobo-Dioulasso Airport' },
    ],
  },
  {
    code: 'NE',
    countryFr: 'Niger',
    countryEn: 'Niger',
    cities: [
      { cityFr: 'Niamey', cityEn: 'Niamey', airportCode: 'NIM', airportName: 'Diori Hamani' },
      { cityFr: 'Agadez', cityEn: 'Agadez', airportCode: 'AJY', airportName: 'Mano Dayak' },
      { cityFr: 'Zinder', cityEn: 'Zinder', airportCode: 'ZND', airportName: 'Zinder Airport' },
      { cityFr: 'Maradi', cityEn: 'Maradi', airportCode: 'MFQ', airportName: 'Maradi Airport' },
    ],
  },
  {
    code: 'GN',
    countryFr: 'Guinée Conakry',
    countryEn: 'Guinea-Conakry',
    cities: [
      { cityFr: 'Conakry', cityEn: 'Conakry', airportCode: 'CKY', airportName: 'Ahmed Sékou Touré' },
      { cityFr: 'Kankan', cityEn: 'Kankan', airportCode: 'KNN', airportName: 'Kankan Airport' },
      { cityFr: 'Labé', cityEn: 'Labé', airportCode: 'LEK', airportName: 'Tata Airport' },
    ],
  },
];
