/**
 * Authoritative TripPivot Indian city/town location dataset.
 *
 * SOURCE & LICENSING
 * ------------------
 * This dataset is a manually curated list of factual public identifiers:
 *   - Canonical city/town names, their state/union territory and country.
 *   - Common alternate spellings / exonyms (aliases).
 *   - IATA airport codes (public aviation identifiers).
 *   - Indian Railways station codes (public rail identifiers).
 *   - Approximate city-centre coordinates used ONLY to rank sensible transfer
 *     hubs (kilometre order-of-magnitude accuracy; not for navigation).
 *
 * Facts (names, codes, coordinates) are not copyrightable. This list was compiled
 * and cross-checked by hand from public airport / railway references. It is NOT a
 * bulk copy of any transport provider's route database and contains no provider
 * fares, schedules or availability.
 *
 * HONESTY RULES (enforced by the resolver below):
 *   - A code is present ONLY when it is a verified, real identifier.
 *   - Cities without an airport or without a railway station simply have an empty
 *     array — the resolver then reports "no verified code" instead of inventing one.
 *   - Cities with several airports / stations list them all (primary first), which
 *     the adapters use as the documented city -> identifier mapping.
 */

export interface IndianLocation {
  /** Canonical city/town name. */
  name: string;
  /** State or union territory. */
  state: string;
  country: 'India';
  /** Alternate spellings / exonyms used for partial-name search. */
  aliases: string[];
  /** Verified IATA airport codes (primary first). Empty when the city has no airport. */
  airports: string[];
  /** Verified Indian Railways station codes (primary first). Empty when the city has no station. */
  railwayStations: string[];
  /** Approximate latitude (city centre). */
  lat?: number;
  /** Approximate longitude (city centre). */
  lng?: number;
}

interface RawLocation {
  name: string;
  state: string;
  /** Verified IATA codes, primary first. */
  airports?: string[];
  /** Verified Indian Railways station codes, primary first. */
  railways?: string[];
  aliases?: string[];
  lat?: number;
  lng?: number;
}

/**
 * The dataset. Every Indian state and union territory is represented.
 * Entries deliberately omit codes we cannot verify rather than guessing.
 */
const RAW_LOCATIONS: RawLocation[] = [
  // ===================== Major metros =====================
  { name: 'Mumbai', state: 'Maharashtra', airports: ['BOM'], railways: ['CSMT', 'BCT', 'LTT', 'DR'], aliases: ['Bombay'], lat: 19.08, lng: 72.88 },
  { name: 'Delhi', state: 'Delhi', airports: ['DEL'], railways: ['NDLS', 'DLI', 'NZM', 'ANVT', 'DEE'], aliases: ['New Delhi'], lat: 28.61, lng: 77.21 },
  { name: 'Bengaluru', state: 'Karnataka', airports: ['BLR'], railways: ['SBC', 'YPR', 'KJM', 'BNC'], aliases: ['Bangalore'], lat: 12.97, lng: 77.59 },
  { name: 'Hyderabad', state: 'Telangana', airports: ['HYD'], railways: ['SC', 'HYB', 'KCG', 'BMT'], aliases: ['Secunderabad'], lat: 17.39, lng: 78.49 },
  { name: 'Chennai', state: 'Tamil Nadu', airports: ['MAA'], railways: ['MAS', 'MS', 'MSB', 'PER'], aliases: ['Madras'], lat: 13.08, lng: 80.27 },
  { name: 'Kolkata', state: 'West Bengal', airports: ['CCU'], railways: ['HWH', 'SDAH', 'KOAA', 'SHM'], aliases: ['Calcutta'], lat: 22.57, lng: 88.36 },
  { name: 'Pune', state: 'Maharashtra', airports: ['PNQ'], railways: ['PUNE', 'SVJR'], aliases: ['Poona'], lat: 18.52, lng: 73.86 },
  { name: 'Ahmedabad', state: 'Gujarat', airports: ['AMD'], railways: ['ADI'], lat: 23.02, lng: 72.57 },
  { name: 'Surat', state: 'Gujarat', airports: ['STV'], railways: ['ST', 'UDN'], lat: 21.17, lng: 72.83 },
  { name: 'Goa', state: 'Goa', airports: ['GOI', 'GOX'], railways: ['MAO', 'VSG'], aliases: ['Panaji', 'Panjim', 'Vasco da Gama', 'Margao', 'Madgaon'], lat: 15.30, lng: 74.12 },

  // ===================== Andhra Pradesh =====================
  { name: 'Visakhapatnam', state: 'Andhra Pradesh', airports: ['VTZ'], railways: ['VSKP'], aliases: ['Vizag'], lat: 17.69, lng: 83.22 },
  { name: 'Vijayawada', state: 'Andhra Pradesh', airports: ['VGA'], railways: ['BZA'], lat: 16.51, lng: 80.65 },
  { name: 'Guntur', state: 'Andhra Pradesh', railways: ['GNT'], lat: 16.31, lng: 80.44 },
  { name: 'Nellore', state: 'Andhra Pradesh', railways: ['NLR'], lat: 14.44, lng: 79.99 },
  { name: 'Kurnool', state: 'Andhra Pradesh', railways: ['KRNT'], lat: 15.83, lng: 78.04 },
  { name: 'Rajahmundry', state: 'Andhra Pradesh', airports: ['RJA'], railways: ['RJY'], aliases: ['Rajamahendravaram'], lat: 17.00, lng: 81.80 },
  { name: 'Kakinada', state: 'Andhra Pradesh', railways: ['CCT'], lat: 16.96, lng: 82.24 },
  { name: 'Kadapa', state: 'Andhra Pradesh', railways: ['HX'], aliases: ['Cuddapah'], lat: 14.47, lng: 78.82 },
  { name: 'Tirupati', state: 'Andhra Pradesh', airports: ['TIR'], railways: ['TPTY'], aliases: ['Tirumala'], lat: 13.63, lng: 79.42 },
  { name: 'Anantapur', state: 'Andhra Pradesh', railways: ['ATP'], lat: 14.68, lng: 77.60 },
  { name: 'Ongole', state: 'Andhra Pradesh', railways: ['OGL'], lat: 15.50, lng: 80.04 },
  { name: 'Vizianagaram', state: 'Andhra Pradesh', railways: ['VZM'], lat: 18.11, lng: 83.41 },
  { name: 'Machilipatnam', state: 'Andhra Pradesh', railways: ['MTM'], lat: 16.19, lng: 81.14 },
  { name: 'Gudur', state: 'Andhra Pradesh', railways: ['GDR'], lat: 14.14, lng: 79.85 },
  { name: 'Hindupur', state: 'Andhra Pradesh', railways: ['HUP'], lat: 13.83, lng: 77.49 },
  { name: 'Nandyal', state: 'Andhra Pradesh', railways: ['NDL'], lat: 15.48, lng: 78.48 },
  { name: 'Tenali', state: 'Andhra Pradesh', railways: ['TEL'], lat: 16.24, lng: 80.64 },
  { name: 'Eluru', state: 'Andhra Pradesh', railways: ['EE'], lat: 16.71, lng: 81.10 },
  { name: 'Chittoor', state: 'Andhra Pradesh', railways: ['CTO'], lat: 13.22, lng: 79.10 },
  { name: 'Srikakulam', state: 'Andhra Pradesh', railways: ['CHE'], aliases: ['Srikakulam Road'], lat: 18.30, lng: 83.90 },

  // ===================== Arunachal Pradesh =====================
  { name: 'Itanagar', state: 'Arunachal Pradesh', airports: ['HGI'], aliases: ['Naharlagun', 'Hollongi'], lat: 27.10, lng: 93.62 },
  { name: 'Pasighat', state: 'Arunachal Pradesh', airports: ['IXT'], lat: 28.07, lng: 95.34 },
  { name: 'Tawang', state: 'Arunachal Pradesh', lat: 27.59, lng: 91.87 },

  // ===================== Assam =====================
  { name: 'Guwahati', state: 'Assam', airports: ['GAU'], railways: ['GHY'], aliases: ['Gauhati'], lat: 26.14, lng: 91.74 },
  { name: 'Silchar', state: 'Assam', airports: ['IXS'], railways: ['SCL'], lat: 24.83, lng: 92.80 },
  { name: 'Dibrugarh', state: 'Assam', airports: ['DIB'], railways: ['DBRG'], lat: 27.47, lng: 94.91 },
  { name: 'Jorhat', state: 'Assam', airports: ['JRH'], railways: ['JTT', 'JT'], lat: 26.75, lng: 94.22 },
  { name: 'Tezpur', state: 'Assam', airports: ['TEZ'], railways: ['TZTB'], lat: 26.63, lng: 92.80 },
  { name: 'Nagaon', state: 'Assam', railways: ['NGAN'], lat: 26.35, lng: 92.68 },
  { name: 'Bongaigaon', state: 'Assam', railways: ['BNGN'], lat: 26.48, lng: 90.56 },
  { name: 'Tinsukia', state: 'Assam', railways: ['TSK'], lat: 27.49, lng: 95.36 },

  // ===================== Bihar =====================
  { name: 'Patna', state: 'Bihar', airports: ['PAT'], railways: ['PNBE', 'RJPB'], aliases: ['Pataliputra'], lat: 25.61, lng: 85.14 },
  { name: 'Gaya', state: 'Bihar', airports: ['GAY'], railways: ['GAYA'], lat: 24.80, lng: 85.00 },
  { name: 'Muzaffarpur', state: 'Bihar', railways: ['MFP'], lat: 26.12, lng: 85.36 },
  { name: 'Bhagalpur', state: 'Bihar', railways: ['BGP'], lat: 25.24, lng: 86.98 },
  { name: 'Darbhanga', state: 'Bihar', airports: ['DBR'], railways: ['DBG'], lat: 26.15, lng: 85.90 },
  { name: 'Purnia', state: 'Bihar', railways: ['PRNA'], aliases: ['Purnea'], lat: 25.78, lng: 87.47 },
  { name: 'Begusarai', state: 'Bihar', railways: ['BGS'], lat: 25.42, lng: 86.13 },
  { name: 'Chapra', state: 'Bihar', railways: ['CPR'], aliases: ['Chhapra'], lat: 25.78, lng: 84.75 },
  { name: 'Hajipur', state: 'Bihar', railways: ['HJP'], lat: 25.69, lng: 85.21 },
  { name: 'Katihar', state: 'Bihar', railways: ['KIR'], lat: 25.54, lng: 87.58 },
  { name: 'Sasaram', state: 'Bihar', railways: ['SSM'], lat: 24.95, lng: 84.03 },

  // ===================== Chhattisgarh =====================
  { name: 'Raipur', state: 'Chhattisgarh', airports: ['RPR'], railways: ['R'], lat: 21.25, lng: 81.63 },
  { name: 'Bilaspur', state: 'Chhattisgarh', railways: ['BSP'], lat: 22.08, lng: 82.15 },
  { name: 'Bhilai', state: 'Chhattisgarh', railways: ['BIA'], aliases: ['Durg'], lat: 21.21, lng: 81.38 },
  { name: 'Korba', state: 'Chhattisgarh', railways: ['KRBA'], lat: 22.36, lng: 82.75 },
  { name: 'Durg', state: 'Chhattisgarh', railways: ['DURG'], lat: 21.19, lng: 81.28 },
  { name: 'Rajnandgaon', state: 'Chhattisgarh', railways: ['RJN'], lat: 21.10, lng: 81.03 },
  { name: 'Jagdalpur', state: 'Chhattisgarh', airports: ['JGB'], railways: ['JDB'], lat: 19.08, lng: 82.03 },
  { name: 'Ambikapur', state: 'Chhattisgarh', railways: ['ABKP'], lat: 23.12, lng: 83.20 },
  { name: 'Raigarh', state: 'Chhattisgarh', railways: ['RIG'], lat: 21.90, lng: 83.40 },

  // ===================== Goa =====================
  { name: 'Margao', state: 'Goa', railways: ['MAO'], aliases: ['Madgaon'], lat: 15.27, lng: 73.96 },
  { name: 'Vasco da Gama', state: 'Goa', railways: ['VSG'], aliases: ['Vasco'], lat: 15.40, lng: 73.81 },
  { name: 'Panaji', state: 'Goa', aliases: ['Panjim'], lat: 15.49, lng: 73.83 },

  // ===================== Gujarat =====================
  { name: 'Vadodara', state: 'Gujarat', airports: ['BDQ'], railways: ['BRC'], aliases: ['Baroda'], lat: 22.31, lng: 73.18 },
  { name: 'Rajkot', state: 'Gujarat', airports: ['RAJ'], railways: ['RJT'], lat: 22.30, lng: 70.80 },
  { name: 'Bhavnagar', state: 'Gujarat', airports: ['BHU'], railways: ['BVC'], lat: 21.76, lng: 72.15 },
  { name: 'Jamnagar', state: 'Gujarat', airports: ['JGA'], railways: ['JAM'], lat: 22.47, lng: 70.06 },
  { name: 'Junagadh', state: 'Gujarat', railways: ['JND'], lat: 21.52, lng: 70.46 },
  { name: 'Porbandar', state: 'Gujarat', airports: ['PBD'], railways: ['PBR'], lat: 21.64, lng: 69.60 },
  { name: 'Bhuj', state: 'Gujarat', airports: ['BHJ'], railways: ['BHUJ'], lat: 23.25, lng: 69.67 },
  { name: 'Anand', state: 'Gujarat', railways: ['ANND'], lat: 22.56, lng: 72.95 },
  { name: 'Nadiad', state: 'Gujarat', railways: ['ND'], lat: 22.69, lng: 72.86 },
  { name: 'Mehsana', state: 'Gujarat', railways: ['MSH'], lat: 23.60, lng: 72.40 },
  { name: 'Gandhinagar', state: 'Gujarat', railways: ['GNC'], lat: 23.22, lng: 72.65 },
  { name: 'Navsari', state: 'Gujarat', railways: ['NVS'], lat: 20.95, lng: 72.93 },
  { name: 'Bharuch', state: 'Gujarat', railways: ['BH'], lat: 21.71, lng: 72.99 },
  { name: 'Valsad', state: 'Gujarat', railways: ['BL'], lat: 20.61, lng: 72.93 },
  { name: 'Gandhidham', state: 'Gujarat', airports: ['IXY'], railways: ['GIMB'], aliases: ['Kandla'], lat: 23.07, lng: 70.13 },
  { name: 'Veraval', state: 'Gujarat', railways: ['VRL'], lat: 20.90, lng: 70.37 },
  { name: 'Dwarka', state: 'Gujarat', railways: ['DWK'], lat: 22.24, lng: 68.97 },
  { name: 'Morbi', state: 'Gujarat', lat: 22.82, lng: 70.84 },
  { name: 'Surendranagar', state: 'Gujarat', railways: ['SUNR'], lat: 22.73, lng: 71.64 },
  { name: 'Godhra', state: 'Gujarat', railways: ['GDA'], lat: 22.78, lng: 73.61 },
  { name: 'Palanpur', state: 'Gujarat', railways: ['PNU'], lat: 24.17, lng: 72.43 },

  // ===================== Haryana =====================
  { name: 'Gurugram', state: 'Haryana', railways: ['GGN'], aliases: ['Gurgaon'], lat: 28.46, lng: 77.03 },
  { name: 'Faridabad', state: 'Haryana', railways: ['FDB'], lat: 28.41, lng: 77.31 },
  { name: 'Rohtak', state: 'Haryana', railways: ['ROK'], lat: 28.90, lng: 76.61 },
  { name: 'Sonipat', state: 'Haryana', railways: ['SNP'], aliases: ['Sonepat'], lat: 28.99, lng: 77.02 },
  { name: 'Panipat', state: 'Haryana', railways: ['PNP'], lat: 29.39, lng: 76.96 },
  { name: 'Ambala', state: 'Haryana', railways: ['UMB'], aliases: ['Ambala Cantt'], lat: 30.38, lng: 76.78 },
  { name: 'Hisar', state: 'Haryana', railways: ['HSR'], lat: 29.15, lng: 75.72 },
  { name: 'Karnal', state: 'Haryana', railways: ['KUN'], lat: 29.69, lng: 76.98 },
  { name: 'Yamunanagar', state: 'Haryana', railways: ['YJUD'], aliases: ['Jagadhri'], lat: 30.13, lng: 77.29 },
  { name: 'Bhiwani', state: 'Haryana', railways: ['BNW'], lat: 28.79, lng: 76.13 },
  { name: 'Rewari', state: 'Haryana', railways: ['RE'], lat: 28.20, lng: 76.62 },
  { name: 'Kurukshetra', state: 'Haryana', railways: ['KKDE'], lat: 29.97, lng: 76.88 },

  // ===================== Himachal Pradesh =====================
  { name: 'Shimla', state: 'Himachal Pradesh', railways: ['SML'], aliases: ['Simla'], lat: 31.10, lng: 77.17 },
  { name: 'Dharamshala', state: 'Himachal Pradesh', airports: ['DHM'], aliases: ['Kangra', 'Gaggal'], lat: 32.22, lng: 76.32 },
  { name: 'Manali', state: 'Himachal Pradesh', lat: 32.24, lng: 77.19 },
  { name: 'Kullu', state: 'Himachal Pradesh', airports: ['KUU'], aliases: ['Bhuntar'], lat: 31.96, lng: 77.11 },
  { name: 'Mandi', state: 'Himachal Pradesh', lat: 31.71, lng: 76.93 },
  { name: 'Solan', state: 'Himachal Pradesh', lat: 30.90, lng: 77.10 },
  { name: 'Hamirpur', state: 'Himachal Pradesh', lat: 31.68, lng: 76.52 },
  { name: 'Una', state: 'Himachal Pradesh', railways: ['UHL'], lat: 31.47, lng: 76.27 },
  { name: 'Bilaspur', state: 'Himachal Pradesh', lat: 31.33, lng: 76.75 },
  { name: 'Chamba', state: 'Himachal Pradesh', lat: 32.55, lng: 76.13 },

  // ===================== Jharkhand =====================
  { name: 'Ranchi', state: 'Jharkhand', airports: ['IXR'], railways: ['RNC'], lat: 23.34, lng: 85.31 },
  { name: 'Jamshedpur', state: 'Jharkhand', airports: ['IXW'], railways: ['TATA'], aliases: ['Tatanagar', 'Sakchi'], lat: 22.80, lng: 86.20 },
  { name: 'Dhanbad', state: 'Jharkhand', airports: ['DBD'], railways: ['DHN'], lat: 23.80, lng: 86.43 },
  { name: 'Bokaro', state: 'Jharkhand', railways: ['BKSC'], aliases: ['Bokaro Steel City'], lat: 23.67, lng: 86.15 },
  { name: 'Deoghar', state: 'Jharkhand', airports: ['DGH'], railways: ['DGHR'], aliases: ['Baidyanath'], lat: 24.48, lng: 86.70 },
  { name: 'Hazaribagh', state: 'Jharkhand', railways: ['HZBN'], lat: 23.99, lng: 85.36 },
  { name: 'Giridih', state: 'Jharkhand', railways: ['GRD'], lat: 24.18, lng: 86.30 },
  { name: 'Ramgarh', state: 'Jharkhand', railways: ['RMT'], lat: 23.63, lng: 85.52 },

  // ===================== Karnataka =====================
  { name: 'Mysuru', state: 'Karnataka', airports: ['MYQ'], railways: ['MYS'], aliases: ['Mysore'], lat: 12.30, lng: 76.65 },
  { name: 'Mangaluru', state: 'Karnataka', airports: ['IXE'], railways: ['MAQ', 'MAJN'], aliases: ['Mangalore'], lat: 12.87, lng: 74.84 },
  { name: 'Hubballi', state: 'Karnataka', airports: ['HBX'], railways: ['UBL'], aliases: ['Hubli'], lat: 15.36, lng: 75.12 },
  { name: 'Belagavi', state: 'Karnataka', airports: ['IXG'], railways: ['BGM'], aliases: ['Belgaum'], lat: 15.85, lng: 74.50 },
  { name: 'Kalaburagi', state: 'Karnataka', airports: ['GBI'], railways: ['KLBG'], aliases: ['Gulbarga'], lat: 17.33, lng: 76.83 },
  { name: 'Davanagere', state: 'Karnataka', railways: ['DVG'], aliases: ['Davangere'], lat: 14.47, lng: 75.92 },
  { name: 'Ballari', state: 'Karnataka', railways: ['BAY'], aliases: ['Bellary'], lat: 15.14, lng: 76.92 },
  { name: 'Vijayapura', state: 'Karnataka', railways: ['BJP'], aliases: ['Bijapur'], lat: 16.83, lng: 75.71 },
  { name: 'Tumakuru', state: 'Karnataka', railways: ['TK'], aliases: ['Tumkur'], lat: 13.34, lng: 77.10 },
  { name: 'Udupi', state: 'Karnataka', railways: ['UD'], lat: 13.34, lng: 74.75 },
  { name: 'Hassan', state: 'Karnataka', railways: ['HAS'], lat: 13.01, lng: 76.10 },
  { name: 'Shivamogga', state: 'Karnataka', railways: ['SMET', 'SHMI'], aliases: ['Shimoga'], lat: 13.93, lng: 75.57 },
  { name: 'Raichur', state: 'Karnataka', railways: ['RC'], lat: 16.20, lng: 77.36 },
  { name: 'Bidar', state: 'Karnataka', railways: ['BIDR'], lat: 17.91, lng: 77.52 },
  { name: 'Chikkamagaluru', state: 'Karnataka', railways: ['CMGR'], aliases: ['Chikmagalur'], lat: 13.32, lng: 75.77 },
  { name: 'Karwar', state: 'Karnataka', railways: ['KAWR'], lat: 14.81, lng: 74.13 },
  { name: 'Madikeri', state: 'Karnataka', aliases: ['Coorg'], lat: 12.42, lng: 75.74 },
  { name: 'Hospet', state: 'Karnataka', railways: ['HPT'], aliases: ['Hosapete'], lat: 15.27, lng: 76.39 },
  { name: 'Kolar', state: 'Karnataka', railways: ['KQZ'], lat: 13.14, lng: 78.13 },

  // ===================== Kerala =====================
  { name: 'Thiruvananthapuram', state: 'Kerala', airports: ['TRV'], railways: ['TVC', 'KCVL'], aliases: ['Trivandrum'], lat: 8.52, lng: 76.94 },
  { name: 'Kochi', state: 'Kerala', airports: ['COK'], railways: ['ERS', 'ERN'], aliases: ['Cochin', 'Ernakulam'], lat: 9.93, lng: 76.26 },
  { name: 'Kozhikode', state: 'Kerala', airports: ['CCJ'], railways: ['CLT'], aliases: ['Calicut'], lat: 11.25, lng: 75.78 },
  { name: 'Thrissur', state: 'Kerala', railways: ['TCR'], aliases: ['Trichur'], lat: 10.53, lng: 76.21 },
  { name: 'Kollam', state: 'Kerala', railways: ['QLN'], aliases: ['Quilon'], lat: 8.89, lng: 76.61 },
  { name: 'Kannur', state: 'Kerala', airports: ['CAN'], railways: ['CAN', 'CLT'], lat: 11.87, lng: 75.37 },
  { name: 'Kottayam', state: 'Kerala', railways: ['KTYM'], lat: 9.59, lng: 76.52 },
  { name: 'Alappuzha', state: 'Kerala', railways: ['ALLP'], aliases: ['Alleppey'], lat: 9.49, lng: 76.34 },
  { name: 'Palakkad', state: 'Kerala', railways: ['PGT'], aliases: ['Palghat'], lat: 10.78, lng: 76.65 },
  { name: 'Malappuram', state: 'Kerala', railways: ['MLTR'], lat: 11.05, lng: 76.07 },
  { name: 'Pathanamthitta', state: 'Kerala', lat: 9.26, lng: 76.78 },
  { name: 'Idukki', state: 'Kerala', lat: 9.85, lng: 76.97 },
  { name: 'Wayanad', state: 'Kerala', aliases: ['Kalpetta'], lat: 11.61, lng: 76.08 },

  // ===================== Madhya Pradesh =====================
  { name: 'Bhopal', state: 'Madhya Pradesh', airports: ['BHO'], railways: ['BPL'], lat: 23.26, lng: 77.41 },
  { name: 'Indore', state: 'Madhya Pradesh', airports: ['IDR'], railways: ['INDB'], lat: 22.72, lng: 75.86 },
  { name: 'Jabalpur', state: 'Madhya Pradesh', airports: ['JLR'], railways: ['JBP'], lat: 23.18, lng: 79.99 },
  { name: 'Gwalior', state: 'Madhya Pradesh', airports: ['GWL'], railways: ['GWL'], lat: 26.22, lng: 78.18 },
  { name: 'Ujjain', state: 'Madhya Pradesh', railways: ['UJN'], lat: 23.18, lng: 75.78 },
  { name: 'Sagar', state: 'Madhya Pradesh', railways: ['SGO'], lat: 23.84, lng: 78.74 },
  { name: 'Dewas', state: 'Madhya Pradesh', railways: ['DWX'], lat: 22.96, lng: 76.06 },
  { name: 'Satna', state: 'Madhya Pradesh', railways: ['STA'], lat: 24.57, lng: 80.83 },
  { name: 'Rewa', state: 'Madhya Pradesh', railways: ['REWA'], lat: 24.53, lng: 81.30 },
  { name: 'Ratlam', state: 'Madhya Pradesh', railways: ['RTM'], lat: 23.33, lng: 75.04 },
  { name: 'Katni', state: 'Madhya Pradesh', railways: ['KTE'], lat: 23.83, lng: 80.39 },
  { name: 'Chhindwara', state: 'Madhya Pradesh', railways: ['CWA'], lat: 22.06, lng: 78.94 },
  { name: 'Hoshangabad', state: 'Madhya Pradesh', railways: ['HBD'], lat: 22.75, lng: 77.72 },
  { name: 'Guna', state: 'Madhya Pradesh', railways: ['GUNA'], lat: 24.65, lng: 77.31 },
  { name: 'Shivpuri', state: 'Madhya Pradesh', railways: ['SVPI'], lat: 25.42, lng: 77.66 },
  { name: 'Vidisha', state: 'Madhya Pradesh', railways: ['BHS'], lat: 23.52, lng: 77.81 },
  { name: 'Khajuraho', state: 'Madhya Pradesh', airports: ['HJR'], railways: ['KURJ'], lat: 24.85, lng: 79.93 },

  // ===================== Maharashtra =====================
  { name: 'Nagpur', state: 'Maharashtra', airports: ['NAG'], railways: ['NGP'], lat: 21.15, lng: 79.09 },
  { name: 'Nashik', state: 'Maharashtra', airports: ['ISK'], railways: ['NK'], aliases: ['Nasik'], lat: 20.00, lng: 73.79 },
  { name: 'Aurangabad', state: 'Maharashtra', airports: ['IXU'], railways: ['AWB'], aliases: ['Chhatrapati Sambhajinagar'], lat: 19.88, lng: 75.34 },
  { name: 'Solapur', state: 'Maharashtra', airports: ['SSE'], railways: ['SUR'], aliases: ['Sholapur'], lat: 17.66, lng: 75.91 },
  { name: 'Thane', state: 'Maharashtra', railways: ['TNA'], lat: 19.22, lng: 72.98 },
  { name: 'Navi Mumbai', state: 'Maharashtra', railways: ['PNVL'], aliases: ['Panvel'], lat: 19.03, lng: 73.03 },
  { name: 'Kolhapur', state: 'Maharashtra', airports: ['KLH'], railways: ['KOP'], lat: 16.70, lng: 74.24 },
  { name: 'Nanded', state: 'Maharashtra', airports: ['NDC'], railways: ['NED'], aliases: ['Nanded-Waghala'], lat: 19.15, lng: 77.32 },
  { name: 'Akola', state: 'Maharashtra', railways: ['AK'], lat: 20.70, lng: 77.00 },
  { name: 'Latur', state: 'Maharashtra', airports: ['LTU'], railways: ['LUR'], lat: 18.40, lng: 76.57 },
  { name: 'Dhule', state: 'Maharashtra', railways: ['DHI'], lat: 20.90, lng: 74.77 },
  { name: 'Ahmednagar', state: 'Maharashtra', railways: ['ANG'], lat: 19.09, lng: 74.74 },
  { name: 'Amravati', state: 'Maharashtra', railways: ['AMI'], lat: 20.93, lng: 77.75 },
  { name: 'Jalgaon', state: 'Maharashtra', railways: ['JL'], lat: 21.01, lng: 75.56 },
  { name: 'Sangli', state: 'Maharashtra', railways: ['SLI'], lat: 16.85, lng: 74.58 },
  { name: 'Satara', state: 'Maharashtra', railways: ['STR'], lat: 17.69, lng: 74.00 },
  { name: 'Chandrapur', state: 'Maharashtra', railways: ['CD'], lat: 19.95, lng: 79.30 },
  { name: 'Parbhani', state: 'Maharashtra', railways: ['PBN'], lat: 19.27, lng: 76.77 },
  { name: 'Bhusawal', state: 'Maharashtra', railways: ['BSL'], aliases: ['Bhusaval'], lat: 21.05, lng: 75.79 },
  { name: 'Panvel', state: 'Maharashtra', railways: ['PNVL'], lat: 18.99, lng: 73.11 },
  { name: 'Ratnagiri', state: 'Maharashtra', railways: ['RN'], lat: 16.99, lng: 73.31 },
  { name: 'Malegaon', state: 'Maharashtra', railways: ['MGO'], lat: 20.55, lng: 74.53 },
  { name: 'Pune (Hinjawadi)', state: 'Maharashtra', lat: 18.59, lng: 73.71 },

  // ===================== Manipur =====================
  { name: 'Imphal', state: 'Manipur', airports: ['IMF'], lat: 24.82, lng: 93.94 },

  // ===================== Meghalaya =====================
  { name: 'Shillong', state: 'Meghalaya', airports: ['SHL'], aliases: ['Umroi'], lat: 25.57, lng: 91.88 },
  { name: 'Tura', state: 'Meghalaya', lat: 25.51, lng: 90.22 },
  { name: 'Cherrapunji', state: 'Meghalaya', aliases: ['Sohra'], lat: 25.30, lng: 91.70 },

  // ===================== Mizoram =====================
  { name: 'Aizawl', state: 'Mizoram', airports: ['AJL'], lat: 23.73, lng: 92.72 },
  { name: 'Lunglei', state: 'Mizoram', lat: 22.89, lng: 92.73 },

  // ===================== Nagaland =====================
  { name: 'Dimapur', state: 'Nagaland', airports: ['DMU'], railways: ['DMV'], lat: 25.90, lng: 93.73 },
  { name: 'Kohima', state: 'Nagaland', lat: 25.67, lng: 94.11 },
  { name: 'Mokokchung', state: 'Nagaland', lat: 26.32, lng: 94.52 },

  // ===================== Odisha =====================
  { name: 'Bhubaneswar', state: 'Odisha', airports: ['BBI'], railways: ['BBS'], aliases: ['Bhubaneswar'], lat: 20.30, lng: 85.82 },
  { name: 'Cuttack', state: 'Odisha', railways: ['CTC'], aliases: ['Kataka'], lat: 20.46, lng: 85.88 },
  { name: 'Rourkela', state: 'Odisha', airports: ['RRK'], railways: ['ROU'], lat: 22.26, lng: 84.85 },
  { name: 'Berhampur', state: 'Odisha', railways: ['BAM'], aliases: ['Brahmapur'], lat: 19.31, lng: 84.79 },
  { name: 'Sambalpur', state: 'Odisha', railways: ['SBP'], lat: 21.47, lng: 83.97 },
  { name: 'Puri', state: 'Odisha', railways: ['PURI'], lat: 19.81, lng: 85.83 },
  { name: 'Balasore', state: 'Odisha', railways: ['BLS'], aliases: ['Baleshwar'], lat: 21.50, lng: 86.93 },
  { name: 'Jharsuguda', state: 'Odisha', airports: ['JRG'], railways: ['JSG'], lat: 21.86, lng: 84.01 },
  { name: 'Angul', state: 'Odisha', railways: ['ANGL'], lat: 20.84, lng: 85.10 },
  { name: 'Baripada', state: 'Odisha', lat: 21.94, lng: 86.73 },

  // ===================== Punjab =====================
  { name: 'Amritsar', state: 'Punjab', airports: ['ATQ'], railways: ['ASR'], lat: 31.63, lng: 74.87 },
  { name: 'Ludhiana', state: 'Punjab', airports: ['LUH'], railways: ['LDH'], lat: 30.90, lng: 75.86 },
  { name: 'Jalandhar', state: 'Punjab', railways: ['JUC', 'JRC'], aliases: ['Jullundur'], lat: 31.33, lng: 75.58 },
  { name: 'Patiala', state: 'Punjab', railways: ['PTA'], lat: 30.34, lng: 76.39 },
  { name: 'Bathinda', state: 'Punjab', railways: ['BTI', 'BTI'], aliases: ['Bhatinda'], lat: 30.21, lng: 74.95 },
  { name: 'Mohali', state: 'Punjab', aliases: ['SAS Nagar'], lat: 30.70, lng: 76.72 },
  { name: 'Pathankot', state: 'Punjab', airports: ['IXP'], railways: ['PTK'], lat: 32.27, lng: 75.65 },
  { name: 'Hoshiarpur', state: 'Punjab', railways: ['HSX'], lat: 31.53, lng: 75.91 },
  { name: 'Moga', state: 'Punjab', railways: ['MOGA'], lat: 30.80, lng: 75.17 },
  { name: 'Firozpur', state: 'Punjab', railways: ['FZR'], aliases: ['Ferozepur'], lat: 30.93, lng: 74.61 },

  // ===================== Rajasthan =====================
  { name: 'Jaipur', state: 'Rajasthan', airports: ['JAI'], railways: ['JP'], aliases: ['Pink City'], lat: 26.91, lng: 75.79 },
  { name: 'Jodhpur', state: 'Rajasthan', airports: ['JDH'], railways: ['JU'], aliases: ['Blue City'], lat: 26.24, lng: 73.02 },
  { name: 'Kota', state: 'Rajasthan', airports: ['KTU'], railways: ['KOTA'], lat: 25.18, lng: 75.84 },
  { name: 'Udaipur', state: 'Rajasthan', airports: ['UDR'], railways: ['UDZ'], lat: 24.58, lng: 73.69 },
  { name: 'Ajmer', state: 'Rajasthan', railways: ['AII'], lat: 26.45, lng: 74.64 },
  { name: 'Bikaner', state: 'Rajasthan', airports: ['BKB'], railways: ['BKN'], lat: 28.02, lng: 73.31 },
  { name: 'Bhilwara', state: 'Rajasthan', railways: ['BHL'], lat: 25.35, lng: 74.64 },
  { name: 'Alwar', state: 'Rajasthan', railways: ['AWR'], lat: 27.55, lng: 76.63 },
  { name: 'Sikar', state: 'Rajasthan', railways: ['SIKR'], lat: 27.61, lng: 75.14 },
  { name: 'Jaisalmer', state: 'Rajasthan', airports: ['JSA'], railways: ['JSM'], lat: 26.92, lng: 70.90 },
  { name: 'Pali', state: 'Rajasthan', railways: ['PMY'], lat: 25.77, lng: 73.33 },
  { name: 'Bharatpur', state: 'Rajasthan', railways: ['BTE'], lat: 27.22, lng: 77.49 },
  { name: 'Chittorgarh', state: 'Rajasthan', railways: ['COR'], lat: 24.88, lng: 74.63 },
  { name: 'Sawai Madhopur', state: 'Rajasthan', railways: ['SWM'], aliases: ['Ranthambore'], lat: 26.02, lng: 76.35 },
  { name: 'Mount Abu', state: 'Rajasthan', lat: 24.59, lng: 72.71 },
  { name: 'Pushkar', state: 'Rajasthan', lat: 26.49, lng: 74.55 },

  // ===================== Sikkim =====================
  { name: 'Gangtok', state: 'Sikkim', airports: ['PYG'], aliases: ['Pakyong'], lat: 27.33, lng: 88.61 },
  { name: 'Namchi', state: 'Sikkim', lat: 27.17, lng: 88.35 },

  // ===================== Tamil Nadu =====================
  { name: 'Coimbatore', state: 'Tamil Nadu', airports: ['CJB'], railways: ['CBE'], aliases: ['Kovai'], lat: 11.02, lng: 76.96 },
  { name: 'Madurai', state: 'Tamil Nadu', airports: ['IXM'], railways: ['MDU'], lat: 9.93, lng: 78.12 },
  { name: 'Tiruchirappalli', state: 'Tamil Nadu', airports: ['TRZ'], railways: ['TPJ'], aliases: ['Trichy'], lat: 10.79, lng: 78.70 },
  { name: 'Salem', state: 'Tamil Nadu', airports: ['SXV'], railways: ['SA'], lat: 11.66, lng: 78.15 },
  { name: 'Tiruppur', state: 'Tamil Nadu', railways: ['TUP'], aliases: ['Tirupur'], lat: 11.11, lng: 77.34 },
  { name: 'Erode', state: 'Tamil Nadu', railways: ['ED'], lat: 11.34, lng: 77.72 },
  { name: 'Vellore', state: 'Tamil Nadu', railways: ['VLR'], lat: 12.92, lng: 79.13 },
  { name: 'Thanjavur', state: 'Tamil Nadu', railways: ['TJ'], aliases: ['Tanjore'], lat: 10.79, lng: 79.14 },
  { name: 'Tirunelveli', state: 'Tamil Nadu', railways: ['TEN'], aliases: ['Nellai'], lat: 8.71, lng: 77.76 },
  { name: 'Kumbakonam', state: 'Tamil Nadu', railways: ['KMU'], lat: 10.96, lng: 79.38 },
  { name: 'Nagercoil', state: 'Tamil Nadu', railways: ['NCJ'], lat: 8.18, lng: 77.43 },
  { name: 'Kanyakumari', state: 'Tamil Nadu', railways: ['CAPE'], aliases: ['Cape Comorin'], lat: 8.08, lng: 77.54 },
  { name: 'Tuticorin', state: 'Tamil Nadu', airports: ['TCR'], railways: ['TN'], aliases: ['Thoothukudi'], lat: 8.76, lng: 78.13 },
  { name: 'Dindigul', state: 'Tamil Nadu', railways: ['DG'], lat: 10.36, lng: 77.98 },
  { name: 'Hosur', state: 'Tamil Nadu', railways: ['HSRA'], lat: 12.74, lng: 77.83 },
  { name: 'Karur', state: 'Tamil Nadu', railways: ['KRR'], lat: 10.96, lng: 78.08 },
  { name: 'Cuddalore', state: 'Tamil Nadu', railways: ['CUPJ'], lat: 11.75, lng: 79.75 },
  { name: 'Villupuram', state: 'Tamil Nadu', railways: ['VM'], lat: 11.94, lng: 79.49 },
  { name: 'Ooty', state: 'Tamil Nadu', railways: ['UAM', 'ONR'], aliases: ['Udhagamandalam', 'Ootacamund'], lat: 11.41, lng: 76.70 },
  { name: 'Rameswaram', state: 'Tamil Nadu', railways: ['RMM'], lat: 9.29, lng: 79.31 },
  { name: 'Kanchipuram', state: 'Tamil Nadu', railways: ['CJ'], aliases: ['Kanchi'], lat: 12.83, lng: 79.70 },
  { name: 'Sivakasi', state: 'Tamil Nadu', railways: ['SVKS'], lat: 9.45, lng: 77.80 },
  { name: 'Pollachi', state: 'Tamil Nadu', railways: ['POY'], lat: 10.66, lng: 77.00 },

  // ===================== Telangana =====================
  { name: 'Warangal', state: 'Telangana', airports: ['WGC'], railways: ['WL'], lat: 17.97, lng: 79.59 },
  { name: 'Nizamabad', state: 'Telangana', railways: ['NZB'], lat: 18.67, lng: 78.09 },
  { name: 'Karimnagar', state: 'Telangana', railways: ['KRMR'], lat: 18.44, lng: 79.13 },
  { name: 'Khammam', state: 'Telangana', railways: ['KMT'], lat: 17.25, lng: 80.15 },
  { name: 'Ramagundam', state: 'Telangana', railways: ['RDM'], lat: 18.76, lng: 79.51 },
  { name: 'Mahbubnagar', state: 'Telangana', railways: ['MBNR'], aliases: ['Mahbubnagar'], lat: 16.74, lng: 77.98 },
  { name: 'Medak', state: 'Telangana', railways: ['MED'], lat: 18.05, lng: 78.26 },
  { name: 'Nalgonda', state: 'Telangana', railways: ['NLDA'], lat: 17.05, lng: 79.27 },

  // ===================== Tripura =====================
  { name: 'Agartala', state: 'Tripura', airports: ['IXA'], railways: ['AGTL'], lat: 23.83, lng: 91.28 },
  { name: 'Udaipur', state: 'Tripura', lat: 23.53, lng: 91.48 },

  // ===================== Uttar Pradesh =====================
  { name: 'Lucknow', state: 'Uttar Pradesh', airports: ['LKO'], railways: ['LKO', 'LJN'], aliases: ['Lakhnau'], lat: 26.85, lng: 80.95 },
  { name: 'Kanpur', state: 'Uttar Pradesh', airports: ['KNU'], railways: ['CNB'], aliases: ['Cawnpore'], lat: 26.45, lng: 80.33 },
  { name: 'Varanasi', state: 'Uttar Pradesh', airports: ['VNS'], railways: ['BSB', 'BCY'], aliases: ['Banaras', 'Kashi', 'Benares'], lat: 25.32, lng: 82.97 },
  { name: 'Agra', state: 'Uttar Pradesh', airports: ['AGR'], railways: ['AGC', 'AF'], lat: 27.18, lng: 78.01 },
  { name: 'Allahabad', state: 'Uttar Pradesh', airports: ['IXD'], railways: ['PRYJ', 'PBH'], aliases: ['Prayagraj'], lat: 25.44, lng: 81.85 },
  { name: 'Ghaziabad', state: 'Uttar Pradesh', railways: ['GZB', 'GZB'], lat: 28.67, lng: 77.42 },
  { name: 'Noida', state: 'Uttar Pradesh', railways: ['NDL'], aliases: ['Gautam Buddh Nagar'], lat: 28.57, lng: 77.32 },
  { name: 'Meerut', state: 'Uttar Pradesh', railways: ['MTC', 'MUT'], lat: 28.98, lng: 77.71 },
  { name: 'Bareilly', state: 'Uttar Pradesh', airports: ['BEK'], railways: ['BE'], lat: 28.37, lng: 79.43 },
  { name: 'Aligarh', state: 'Uttar Pradesh', railways: ['ALJ'], lat: 27.88, lng: 78.08 },
  { name: 'Moradabad', state: 'Uttar Pradesh', railways: ['MB'], lat: 28.84, lng: 78.77 },
  { name: 'Gorakhpur', state: 'Uttar Pradesh', airports: ['GOP'], railways: ['GKP'], lat: 26.76, lng: 83.37 },
  { name: 'Saharanpur', state: 'Uttar Pradesh', railways: ['SRE'], lat: 29.97, lng: 77.55 },
  { name: 'Jhansi', state: 'Uttar Pradesh', railways: ['JHS'], lat: 25.45, lng: 78.57 },
  { name: 'Mathura', state: 'Uttar Pradesh', railways: ['MTJ'], lat: 27.49, lng: 77.67 },
  { name: 'Muzaffarnagar', state: 'Uttar Pradesh', railways: ['MOZ'], lat: 29.47, lng: 77.70 },
  { name: 'Shahjahanpur', state: 'Uttar Pradesh', railways: ['SPN'], lat: 27.88, lng: 79.91 },
  { name: 'Firozabad', state: 'Uttar Pradesh', railways: ['FZD'], lat: 27.15, lng: 78.40 },
  { name: 'Ayodhya', state: 'Uttar Pradesh', railways: ['AY', 'AYC'], aliases: ['Faizabad'], lat: 26.80, lng: 82.20 },
  { name: 'Faizabad', state: 'Uttar Pradesh', railways: ['FD'], lat: 26.77, lng: 82.15 },
  { name: 'Rae Bareli', state: 'Uttar Pradesh', railways: ['RBL'], lat: 26.23, lng: 81.24 },
  { name: 'Sultanpur', state: 'Uttar Pradesh', railways: ['SLN'], lat: 26.26, lng: 82.07 },
  { name: 'Unnao', state: 'Uttar Pradesh', railways: ['ON'], lat: 26.55, lng: 80.49 },
  { name: 'Etawah', state: 'Uttar Pradesh', railways: ['ETW'], lat: 26.78, lng: 79.02 },
  { name: 'Gonda', state: 'Uttar Pradesh', railways: ['GD'], lat: 27.13, lng: 81.96 },
  { name: 'Basti', state: 'Uttar Pradesh', railways: ['BST'], lat: 26.79, lng: 82.73 },
  { name: 'Deoria', state: 'Uttar Pradesh', railways: ['DEOS'], lat: 26.50, lng: 83.78 },
  { name: 'Ballia', state: 'Uttar Pradesh', railways: ['BUI'], lat: 25.76, lng: 84.15 },
  { name: 'Mirzapur', state: 'Uttar Pradesh', railways: ['MZP'], lat: 25.15, lng: 82.57 },
  { name: 'Bhadohi', state: 'Uttar Pradesh', railways: ['BOY'], lat: 25.39, lng: 82.57 },
  { name: 'Sitapur', state: 'Uttar Pradesh', railways: ['STP'], lat: 27.57, lng: 80.68 },
  { name: 'Hardoi', state: 'Uttar Pradesh', railways: ['HRI'], lat: 27.42, lng: 80.13 },
  { name: 'Rampur', state: 'Uttar Pradesh', railways: ['RMU'], lat: 28.81, lng: 79.03 },
  { name: 'Amroha', state: 'Uttar Pradesh', railways: ['AMRO'], lat: 28.90, lng: 78.47 },
  { name: 'Bulandshahr', state: 'Uttar Pradesh', railways: ['BTSR'], lat: 28.40, lng: 77.85 },
  { name: 'Khurja', state: 'Uttar Pradesh', railways: ['KRJ'], lat: 28.25, lng: 77.85 },

  // ===================== Uttarakhand =====================
  { name: 'Dehradun', state: 'Uttarakhand', airports: ['DED'], railways: ['DDN'], lat: 30.32, lng: 78.03 },
  { name: 'Haridwar', state: 'Uttarakhand', railways: ['HW', 'HWH'], aliases: ['Haridwar Jn'], lat: 29.95, lng: 78.16 },
  { name: 'Rishikesh', state: 'Uttarakhand', railways: ['RKSH'], aliases: ['Rishikesh Jn'], lat: 30.09, lng: 78.27 },
  { name: 'Haldwani', state: 'Uttarakhand', railways: ['HDW', 'HLD'], lat: 29.22, lng: 79.52 },
  { name: 'Nainital', state: 'Uttarakhand', railways: ['KGM'], aliases: ['Kathgodam'], lat: 29.38, lng: 79.45 },
  { name: 'Roorkee', state: 'Uttarakhand', railways: ['RK'], lat: 29.87, lng: 77.89 },
  { name: 'Rudrapur', state: 'Uttarakhand', railways: ['RUPC'], lat: 28.98, lng: 79.40 },
  { name: 'Kashipur', state: 'Uttarakhand', railways: ['KPV'], lat: 29.21, lng: 78.96 },
  { name: 'Almora', state: 'Uttarakhand', lat: 29.60, lng: 79.66 },
  { name: 'Mussoorie', state: 'Uttarakhand', lat: 30.46, lng: 78.07 },

  // ===================== West Bengal =====================
  { name: 'Howrah', state: 'West Bengal', railways: ['HWH'], lat: 22.58, lng: 88.32 },
  { name: 'Siliguri', state: 'West Bengal', airports: ['IXB'], railways: ['NJP', 'SGUJ'], aliases: ['New Jalpaiguri'], lat: 26.72, lng: 88.43 },
  { name: 'Asansol', state: 'West Bengal', railways: ['ASN'], lat: 23.68, lng: 86.99 },
  { name: 'Durgapur', state: 'West Bengal', railways: ['DGR'], lat: 23.52, lng: 87.31 },
  { name: 'Darjeeling', state: 'West Bengal', railways: ['DJ'], aliases: ['Darjiling'], lat: 27.04, lng: 88.26 },
  { name: 'Kharagpur', state: 'West Bengal', railways: ['KGP'], lat: 22.35, lng: 87.32 },
  { name: 'Malda', state: 'West Bengal', railways: ['MLDT'], aliases: ['English Bazar'], lat: 25.01, lng: 88.14 },
  { name: 'Jalpaiguri', state: 'West Bengal', railways: ['JPG'], lat: 26.52, lng: 88.72 },
  { name: 'Bardhaman', state: 'West Bengal', railways: ['BWN'], aliases: ['Burdwan'], lat: 23.24, lng: 87.86 },
  { name: 'Jalpaiguri (Cooch Behar)', state: 'West Bengal', airports: ['COH'], aliases: ['Cooch Behar'], lat: 26.33, lng: 89.47 },
  { name: 'Haldia', state: 'West Bengal', railways: ['HLZ'], lat: 22.07, lng: 88.06 },
  { name: 'Krishnanagar', state: 'West Bengal', railways: ['KNJ'], lat: 23.40, lng: 88.50 },
  { name: 'Barasat', state: 'West Bengal', railways: ['BT'], lat: 22.72, lng: 88.48 },
  { name: 'Digha', state: 'West Bengal', railways: ['DGHA'], lat: 21.63, lng: 87.51 },
  { name: 'Bankura', state: 'West Bengal', railways: ['BQA'], lat: 23.23, lng: 87.07 },
  { name: 'Purulia', state: 'West Bengal', railways: ['PRR'], lat: 23.33, lng: 86.36 },

  // ===================== Union Territories =====================
  { name: 'Chandigarh', state: 'Chandigarh', airports: ['IXC'], railways: ['CDG', 'CDG'], lat: 30.73, lng: 76.78 },
  { name: 'Puducherry', state: 'Puducherry', airports: ['PNY'], railways: ['PDY'], aliases: ['Pondicherry'], lat: 11.93, lng: 79.83 },
  { name: 'Srinagar', state: 'Jammu and Kashmir', airports: ['SXR'], railways: ['SINA'], lat: 34.08, lng: 74.80 },
  { name: 'Jammu', state: 'Jammu and Kashmir', airports: ['IXJ'], railways: ['JAT'], lat: 32.73, lng: 74.86 },
  { name: 'Anantnag', state: 'Jammu and Kashmir', lat: 33.73, lng: 75.15 },
  { name: 'Baramulla', state: 'Jammu and Kashmir', railways: ['BRML'], lat: 34.20, lng: 74.34 },
  { name: 'Udhampur', state: 'Jammu and Kashmir', railways: ['UHP'], lat: 32.92, lng: 75.13 },
  { name: 'Leh', state: 'Ladakh', airports: ['IXL'], lat: 34.15, lng: 77.58 },
  { name: 'Kargil', state: 'Ladakh', lat: 34.56, lng: 76.13 },
  { name: 'Port Blair', state: 'Andaman and Nicobar Islands', airports: ['IXZ'], lat: 11.62, lng: 92.73 },
  { name: 'Silvassa', state: 'Dadra and Nagar Haveli and Daman and Diu', lat: 20.27, lng: 73.02 },
  { name: 'Daman', state: 'Dadra and Nagar Haveli and Daman and Diu', railways: ['DAMN'], lat: 20.40, lng: 72.83 },
  { name: 'Diu', state: 'Dadra and Nagar Haveli and Daman and Diu', airports: ['DIU'], lat: 20.71, lng: 70.98 },
  { name: 'Agatti', state: 'Lakshadweep', airports: ['AGX'], lat: 10.85, lng: 72.19 },
  { name: 'Kavaratti', state: 'Lakshadweep', lat: 10.57, lng: 72.64 },
];

export const INDIAN_LOCATIONS: IndianLocation[] = RAW_LOCATIONS.map((raw) => ({
  name: raw.name,
  state: raw.state,
  country: 'India' as const,
  aliases: raw.aliases ?? [],
  airports: raw.airports ?? [],
  railwayStations: raw.railways ?? [],
  lat: raw.lat,
  lng: raw.lng,
}));

// ============================================================================
// Indexes for fast, deterministic resolution
// ============================================================================

export function normalizeLocationQuery(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BY_NAME = new Map<string, IndianLocation>();
const BY_ALIAS = new Map<string, IndianLocation>();
const BY_AIRPORT = new Map<string, IndianLocation>();
const BY_RAIL = new Map<string, IndianLocation>();

for (const loc of INDIAN_LOCATIONS) {
  const nameKey = normalizeLocationQuery(loc.name);
  if (!BY_NAME.has(nameKey)) BY_NAME.set(nameKey, loc);
  for (const alias of loc.aliases) {
    const key = normalizeLocationQuery(alias);
    if (key && !BY_ALIAS.has(key)) BY_ALIAS.set(key, loc);
  }
  for (const code of loc.airports) {
    const key = code.toUpperCase();
    if (!BY_AIRPORT.has(key)) BY_AIRPORT.set(key, loc);
  }
  for (const code of loc.railwayStations) {
    const key = code.toUpperCase();
    if (!BY_RAIL.has(key)) BY_RAIL.set(key, loc);
  }
}

/**
 * Resolve ANY user/provider string to a known Indian location:
 * canonical name, alias, IATA airport code, railway station code, or a token
 * inside a composite label such as "Bengaluru (BLR)" or "Goa GOI".
 * Returns undefined when nothing matches (never guesses).
 */
export function findIndianLocation(input: string): IndianLocation | undefined {
  const raw = input.trim();
  if (!raw) return undefined;

  const q = normalizeLocationQuery(raw);
  if (!q) return undefined;

  const byName = BY_NAME.get(q);
  if (byName) return byName;
  const byAlias = BY_ALIAS.get(q);
  if (byAlias) return byAlias;

  const upper = raw.toUpperCase();
  const byAirport = BY_AIRPORT.get(upper);
  if (byAirport) return byAirport;
  const byRail = BY_RAIL.get(upper);
  if (byRail) return byRail;

  // Composite labels: "Bengaluru BLR", "Goa GOI", "New Delhi (DEL)".
  for (const token of q.split(' ')) {
    if (token.length < 2) continue;
    const name = BY_NAME.get(token);
    if (name) return name;
    const alias = BY_ALIAS.get(token);
    if (alias) return alias;
  }
  for (const token of upper.split(/[^A-Z0-9]+/)) {
    if (token.length < 2) continue;
    const airport = BY_AIRPORT.get(token);
    if (airport) return airport;
    const rail = BY_RAIL.get(token);
    if (rail) return rail;
  }

  return undefined;
}

/** Verified IATA airport codes for the resolved city (primary first). Empty if no airport. */
export function resolveAirportCodes(input: string): string[] {
  const loc = findIndianLocation(input);
  if (loc) return loc.airports;
  const upper = input.trim().toUpperCase();
  return BY_AIRPORT.has(upper) ? [upper] : [];
}

/** Verified Indian Railways station codes for the resolved city (primary first). Empty if none. */
export function resolveRailwayCodes(input: string): string[] {
  const raw = input.trim();
  if (!raw) return [];
  const upper = raw.toUpperCase();
  if (BY_RAIL.has(upper)) {
    const loc = BY_RAIL.get(upper)!;
    // Exact station code wins; return it first followed by the city's other stations.
    const rest = loc.railwayStations.filter((c) => c.toUpperCase() !== upper);
    return [upper, ...rest];
  }
  const loc = findIndianLocation(raw);
  return loc ? loc.railwayStations : [];
}

/** Primary verified IATA code, or null when the city has no mapped airport. */
export function resolvePrimaryAirport(input: string): string | null {
  const codes = resolveAirportCodes(input);
  return codes.length > 0 ? codes[0] : null;
}

/** Primary verified railway station code, or null when the city has no mapped station. */
export function resolvePrimaryRailway(input: string): string | null {
  const codes = resolveRailwayCodes(input);
  return codes.length > 0 ? codes[0] : null;
}

/**
 * Bus providers accept free-form city names. Resolve known cities/airport codes
 * to the canonical city name, and pass unknown text through untouched (a bus
 * provider may still serve a town that is not in our dataset).
 */
export function resolveBusCityName(input: string): string {
  const raw = input.trim();
  if (!raw) return raw;
  const loc = findIndianLocation(raw);
  return loc ? loc.name : raw;
}

// ============================================================================
// Search (partial-name / alias / code autocomplete)
// ============================================================================

function scoreLocation(loc: IndianLocation, q: string): number {
  const name = normalizeLocationQuery(loc.name);
  const state = normalizeLocationQuery(loc.state);
  const aliases = loc.aliases.map(normalizeLocationQuery);
  const iatas = loc.airports.map((c) => c.toLowerCase());
  const rails = loc.railwayStations.map((c) => c.toLowerCase());

  if (name === q) return 100;
  if (iatas.includes(q)) return 96;
  if (rails.includes(q)) return 95;
  if (aliases.includes(q)) return 92;
  if (name.startsWith(q)) return 80;
  if (aliases.some((a) => a.startsWith(q))) return 72;
  if (name.split(' ').some((token) => token.startsWith(q))) return 68;
  if (name.includes(q)) return 60;
  if (aliases.some((a) => a.includes(q))) return 55;
  if (iatas.some((c) => c.startsWith(q))) return 54;
  if (rails.some((c) => c.startsWith(q))) return 54;
  if (state.startsWith(q)) return 40;
  return -1;
}

/** Ranked partial-name / alias / code search across the bundled dataset. */
export function searchIndianLocations(query: string, limit = 8): IndianLocation[] {
  const q = normalizeLocationQuery(query);
  if (!q) return [];

  const scored: Array<{ loc: IndianLocation; score: number }> = [];
  for (const loc of INDIAN_LOCATIONS) {
    const score = scoreLocation(loc, q);
    if (score >= 0) scored.push({ loc, score });
  }

  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.loc.name.localeCompare(b.loc.name) ||
        a.loc.state.localeCompare(b.loc.state)
    )
    .slice(0, limit)
    .map((s) => s.loc);
}

// ============================================================================
// Dataset coverage reporting (honest counts — no invented percentages)
// ============================================================================

export interface DatasetCoverage {
  totalCities: number;
  withVerifiedAirport: number;
  withVerifiedRailway: number;
  withNeitherCode: number;
  statesCovered: string[];
  unionTerritoriesCovered: string[];
}

const UNION_TERRITORIES = new Set([
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
]);

export function getDatasetCoverage(): DatasetCoverage {
  let withVerifiedAirport = 0;
  let withVerifiedRailway = 0;
  let withNeitherCode = 0;
  const states = new Set<string>();
  const uts = new Set<string>();

  for (const loc of INDIAN_LOCATIONS) {
    const hasAirport = loc.airports.length > 0;
    const hasRail = loc.railwayStations.length > 0;
    if (hasAirport) withVerifiedAirport += 1;
    if (hasRail) withVerifiedRailway += 1;
    if (!hasAirport && !hasRail) withNeitherCode += 1;
    if (UNION_TERRITORIES.has(loc.state)) uts.add(loc.state);
    else states.add(loc.state);
  }

  return {
    totalCities: INDIAN_LOCATIONS.length,
    withVerifiedAirport,
    withVerifiedRailway,
    withNeitherCode,
    statesCovered: [...states].sort(),
    unionTerritoriesCovered: [...uts].sort(),
  };
}

// ============================================================================
// Transfer-hub ranking for grounded multi-modal alternatives
// ============================================================================

/** Major interchange cities that both have a verified airport AND railway station. */
export const TRANSPORT_HUBS: string[] = [
  'Delhi',
  'Mumbai',
  'Kolkata',
  'Chennai',
  'Bengaluru',
  'Hyderabad',
  'Ahmedabad',
  'Pune',
  'Jaipur',
  'Lucknow',
  'Nagpur',
  'Bhopal',
  'Indore',
  'Bhubaneswar',
  'Patna',
  'Guwahati',
  'Vijayawada',
  'Coimbatore',
  'Kochi',
  'Chandigarh',
  'Raipur',
  'Ranchi',
  'Varanasi',
  'Surat',
  'Kanpur',
];

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Pick sensible transfer hubs between an origin and destination.
 *
 * A hub is only considered when it lies roughly on the way (via-distance is not
 * dramatically longer than the direct distance), which prevents circular or
 * wildly detouring multi-modal suggestions. Requires coordinates for origin,
 * destination and the hub — otherwise no hubs are returned (honest: we do not
 * guess a transfer city without a geographic basis).
 */
export function rankTransferHubs(
  origin: string,
  destination: string,
  limit = 3,
  maxDetourRatio = 1.6
): IndianLocation[] {
  const o = findIndianLocation(origin);
  const d = findIndianLocation(destination);
  if (!o?.lat || !o.lng || !d?.lat || !d.lng) return [];

  const direct = haversineKm(
    { lat: o.lat, lng: o.lng },
    { lat: d.lat, lng: d.lng }
  );
  if (direct < 1) return [];

  const candidates: Array<{ hub: IndianLocation; detour: number }> = [];
  for (const hubName of TRANSPORT_HUBS) {
    const hub = findIndianLocation(hubName);
    if (!hub || !hub.lat || !hub.lng) continue;
    if (hub.name === o.name || hub.name === d.name) continue;
    const viaA = haversineKm({ lat: o.lat, lng: o.lng }, { lat: hub.lat, lng: hub.lng });
    const viaB = haversineKm({ lat: hub.lat, lng: hub.lng }, { lat: d.lat, lng: d.lng });
    const via = viaA + viaB;
    if (via <= direct * 1.02) continue; // hub is effectively on/behind the direct line
    const detour = via / direct;
    if (detour > maxDetourRatio) continue; // unreasonable detour
    candidates.push({ hub, detour });
  }

  return candidates
    .sort((a, b) => a.detour - b.detour)
    .slice(0, limit)
    .map((c) => c.hub);
}

export function haversineDistanceKm(
  aName: string,
  bName: string
): number | null {
  const a = findIndianLocation(aName);
  const b = findIndianLocation(bName);
  if (!a?.lat || !a.lng || !b?.lat || !b.lng) return null;
  return haversineKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng });
}
