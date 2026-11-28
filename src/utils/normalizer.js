/**
 * src/utils/normalizer.js - Universal Lead Column Mapper & Phone Standardizer
 */

function getBusinessName(row) {
  if (!row) return '';
  return (
    row['Business Name'] ||
    row['Business_Name'] ||
    row['Name'] ||
    row['Clinic Name'] ||
    row['Hospital Name'] ||
    row['Company'] ||
    row['Title'] ||
    ''
  ).trim();
}

function cleanName(rawName) {
  if (!rawName) return 'Doctor / Clinic Team';
  return rawName
    .replace(/^M\/s\.\s*/i, '')
    .replace(/\s*-\s*(Head Office|Corporate Office|Main Branch|Branch)$/i, '')
    .replace(/\s*-\s*[A-Z\s]+Branch$/i, '')
    .replace(/\s*\(.*\)$/, '')
    .replace(/\s*\[.*\]$/, '')
    .trim();
}

function getPhone(row) {
  if (!row) return null;
  const raw =
    row['Phone Number'] ||
    row['Phone_Number'] ||
    row['Phone'] ||
    row['Mobile'] ||
    row['Contact'] ||
    row['Telephone'] ||
    '';
  if (!raw) return null;

  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 10) {
    digits = '91' + digits;
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = '91' + digits.substring(1);
  } else if (digits.length > 12 && digits.startsWith('91')) {
    digits = digits.substring(0, 12);
  }

  if (digits.length !== 12 || !digits.startsWith('91')) {
    return null;
  }
  return digits;
}

function getDisplayPhone(row) {
  const phone = typeof row === 'string' ? row : getPhone(row);
  if (!phone) return '';
  if (phone.length === 12 && phone.startsWith('91')) {
    return `+91 ${phone.substring(2, 7)} ${phone.substring(7)}`;
  }
  return phone;
}

function getCategory(row) {
  if (!row) return '';
  return (
    row['Category'] ||
    row['Business Type'] ||
    row['Business_Type'] ||
    row['Speciality'] ||
    row['Type'] ||
    ''
  ).trim();
}

function getAddress(row) {
  if (!row) return '';
  return (
    row['Address'] ||
    row['Area / Locality'] ||
    row['Locality'] ||
    row['Area'] ||
    row['City'] ||
    ''
  ).trim();
}

function getRating(row) {
  if (!row) return '5.0';
  const val = row['Rating'] || row['Google Rating'] || row['Stars'] || '5.0';
  const num = parseFloat(val);
  return isNaN(num) ? '5.0' : num.toFixed(1);
}

function getReviewsCount(row) {
  if (!row) return '0';
  const val = row['Reviews Count'] || row['Reviews'] || row['Review Count'] || '0';
  const num = parseInt(val, 10);
  return isNaN(num) ? '0' : String(num);
}

function getOutreachStatus(row) {
  if (!row) return 'Pending';
  return (
    row['Status'] ||
    row['Outreach_Status'] ||
    row['Outreach Status'] ||
    'Pending'
  ).trim();
}

function setOutreachStatus(row, newStatus) {
  if (!row) return;
  row['Status'] = newStatus;
  if ('Outreach_Status' in row) row['Outreach_Status'] = newStatus;
}

// ---------------- Multi-Signal Sector Classification Dictionary ----------------
const SECTOR_PROFILES = {
  fitness: {
    strong: ['gym', 'fitness', 'crossfit', 'workout', 'bodybuilding', "gold's gym", 'gold gym', 'anytime fitness', 'cult.fit', 'yoga studio', 'pilates', 'personal trainer'],
    moderate: ['weight loss', 'trainer', 'aerobics', 'calisthenics', 'strength'],
    negative: [],
  },
  salon_spa: {
    strong: ['salon', 'beauty parlour', 'hair studio', 'spa', 'massage centre', 'makeup studio', 'nail art', 'barbershop', 'unisex salon'],
    moderate: ['facial', 'styling', 'haircut', 'beauty lounge'],
    negative: ['dental', 'doctor', 'hospital', 'orthodont'],
  },
  clinic: {
    strong: [
      'dental', 'dentist', 'clinic', 'hospital', 'doctor', 'dr.', 'physician',
      'orthodont', 'implants', 'invisalign', 'root canal', 'rct', 'dermatolog',
      'pediatric', 'eye care', 'ophthalmolog', 'ayurved', 'homeopath', 'physiotherap',
      'diagnostic', 'pathology', 'radiology', 'polyclinic', 'medanta', 'apollo', 'max healthcare'
    ],
    moderate: ['health', 'care', 'medicare', 'medical', 'surgeon', 'therapy', 'healing', 'nursing'],
    negative: ['pet clinic', 'veterinary', 'hair care salon', 'car clinic', 'shoe clinic', 'phone clinic'],
  },
  realestate: {
    strong: [
      'real estate', 'realtor', 'property broker', 'builder', 'developer',
      'commercial leasing', 'realty', 'properties', 'plots for sale', 'flats for rent',
      'housing society', 'colonizer', 'dlf', 'godrej properties', 'infra'
    ],
    moderate: ['apartments', 'warehouse', 'commercial space', 'residential', 'bhk', 'sq ft', 'floorplan', 'land', 'estates'],
    negative: ['body builder', 'stage builder', 'software builder'],
  },
  jewellery: {
    strong: [
      'jewel', 'jeweller', 'jewellery', 'jewelry', 'diamond', 'gold 22k',
      'ornaments', 'solitaire', 'polki', 'silver ornaments', 'kundan', 'gemstone',
      'tanishq', 'kalyan jewellers', 'malabar gold', 'caratlane', 'bluestone'
    ],
    moderate: ['gems', 'bridal lookbook', 'karat', 'silver', 'bangles', 'necklace', 'gold rate'],
    negative: ["gold's gym", 'gold gym', 'game gems', 'diamond cut salon', 'diamond spa'],
  },
};

function classifyLeadSector(row, explicitMode = 'auto') {
  if (explicitMode && explicitMode !== 'auto') {
    return { sector: explicitMode.toLowerCase(), confidence: 'manual', score: 100 };
  }

  const name = getBusinessName(row).toLowerCase();
  const category = getCategory(row).toLowerCase();
  const address = getAddress(row).toLowerCase();
  const hay = `${name} ${category} ${address}`;

  let bestSector = 'general';
  let bestScore = 0;
  let matched = [];

  for (const [sector, profile] of Object.entries(SECTOR_PROFILES)) {
    let score = 0;
    const currentMatches = [];

    // Check negative keywords first
    for (const neg of profile.negative) {
      if (hay.includes(neg)) {
        score -= 15;
      }
    }

    // Check strong keywords
    for (const kw of profile.strong) {
      if (hay.includes(kw)) {
        // Higher weight if found in Category or Name vs Address
        const weight = (category.includes(kw) || name.includes(kw)) ? 6 : 3;
        score += weight;
        currentMatches.push(kw);
      }
    }

    // Check moderate keywords
    for (const kw of profile.moderate) {
      if (hay.includes(kw)) {
        score += 2;
        currentMatches.push(kw);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestSector = sector;
      matched = currentMatches;
    }
  }

  // Minimum confidence threshold
  if (bestScore < 3) {
    return { sector: 'general', confidence: 'low', score: bestScore, matched: [] };
  }

  const confidence = bestScore >= 6 ? 'high' : 'medium';
  return { sector: bestSector, confidence, score: bestScore, matched };
}

function detectSector(row, explicitMode = 'auto') {
  return classifyLeadSector(row, explicitMode).sector;
}

module.exports = {
  getBusinessName,
  cleanName,
  getPhone,
  getDisplayPhone,
  getCategory,
  getAddress,
  getRating,
  getReviewsCount,
  getOutreachStatus,
  setOutreachStatus,
  detectSector,
  classifyLeadSector,
};
