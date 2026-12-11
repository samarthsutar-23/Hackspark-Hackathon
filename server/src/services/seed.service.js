import bcrypt from 'bcryptjs';
import Booking from '../models/Booking.js';
import BusinessAdmin from '../models/BusinessAdmin.js';
import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import Notification from '../models/Notification.js';
import PredictionHistory from '../models/PredictionHistory.js';
import Queue from '../models/Queue.js';
import QueueHistory from '../models/QueueHistory.js';
import Token from '../models/Token.js';
import User from '../models/User.js';
import Venue from '../models/Venue.js';

export async function seedDemoData() {
  const existingVenues = await Venue.countDocuments();
  if (existingVenues > 0) {
    return;
  }

  console.log('[Seed] Seeding QueueSense AI demo venues, accounts, queues, and tokens...');

  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  const [demoUser, demoEmployee, demoAdmin] = await User.create([
    {
      name: 'Aarav Sharma',
      email: 'user@queuesense.ai',
      phone: '+91 98765 43210',
      passwordHash,
      role: 'user',
      defaultTravelMinutes: 20,
    },
    {
      name: 'Dr. Meera Nair',
      email: 'staff@queuesense.ai',
      phone: '+91 98765 11223',
      passwordHash,
      role: 'employee',
    },
    {
      name: 'Rohan Kulkarni',
      email: 'admin@queuesense.ai',
      phone: '+91 98765 99887',
      passwordHash,
      role: 'admin',
    },
  ]);

  const venues = await Venue.create([
    {
      name: 'City Care Multispecialty Hospital',
      slug: 'city-care-multispecialty-hospital',
      category: 'Hospitals',
      description:
        '24/7 tertiary care hospital with smart OPD, diagnostics, and pharmacy queues.',
      address: '42 Health Avenue, Shivajinagar',
      city: 'Pune',
      distanceKm: 2.4,
      operatingHours: { open: '08:00', close: '21:00' },
      safetyBufferMinutes: 3,
      isDemo: true,
    },
    {
      name: 'Apex National Bank – Downtown',
      slug: 'apex-national-bank-downtown',
      category: 'Banks',
      description:
        'Full-service retail & commercial branch offering express teller and wealth desks.',
      address: '108 MG Road, Camp',
      city: 'Pune',
      distanceKm: 3.1,
      operatingHours: { open: '09:30', close: '16:30' },
      safetyBufferMinutes: 4,
      isDemo: true,
    },
    {
      name: 'GreenLeaf Bistro',
      slug: 'greenleaf-bistro',
      category: 'Restaurants',
      description:
        'Farm-to-table modern dining with virtual waitlist & instant table allocation.',
      address: '19 Koregaon Park Lane 6',
      city: 'Pune',
      distanceKm: 1.8,
      operatingHours: { open: '11:00', close: '23:00' },
      safetyBufferMinutes: 5,
      isDemo: true,
    },
    {
      name: 'VIT Campus Student Services Office',
      slug: 'vit-campus-student-services',
      category: 'College Offices',
      description:
        'Academic registrar, transcripts, scholarship verification, and ID card desk.',
      address: 'Admin Block, Bibwewadi Campus',
      city: 'Pune',
      distanceKm: 1.2,
      operatingHours: { open: '09:00', close: '17:30' },
      safetyBufferMinutes: 2,
      isDemo: true,
    },
    {
      name: 'Metro Civic Service Center',
      slug: 'metro-civic-service-center',
      category: 'Government',
      description:
        'Unified citizen documentation, license renewal, and municipal permits.',
      address: 'Civic Plaza, Deccan Gymkhana',
      city: 'Pune',
      distanceKm: 4.0,
      operatingHours: { open: '09:30', close: '17:30' },
      safetyBufferMinutes: 5,
      isDemo: true,
    },
  ]);

  const [hospital, bank, bistro, campus, civic] = venues;

  demoEmployee.assignedVenueId = hospital._id;
  demoAdmin.assignedVenueId = hospital._id;
  await Promise.all([demoEmployee.save(), demoAdmin.save()]);

  await BusinessAdmin.create({
    userId: demoAdmin._id,
    venueId: hospital._id,
    title: 'Operations Director',
  });

  const departments = await Department.create([
    {
      venueId: hospital._id,
      name: 'General OPD',
      code: 'A',
      description: 'Outpatient physician consultation',
      avgServiceMinutes: 5.5,
    },
    {
      venueId: hospital._id,
      name: 'Diagnostics & Lab',
      code: 'D',
      description: 'Blood work, ECG, and imaging check-in',
      avgServiceMinutes: 7.0,
    },
    {
      venueId: bank._id,
      name: 'Teller & Cash Services',
      code: 'B',
      description: 'Deposits, withdrawals, and demand drafts',
      avgServiceMinutes: 5.0,
    },
    {
      venueId: bank._id,
      name: 'Loans & Advisory',
      code: 'L',
      description: 'Mortgage, business banking, and KYC',
      avgServiceMinutes: 11.0,
    },
    {
      venueId: bistro._id,
      name: 'Main Dining Waitlist',
      code: 'T',
      description: '2-6 guest table seating queue',
      avgServiceMinutes: 8.5,
    },
    {
      venueId: campus._id,
      name: 'Registrar & Transcripts',
      code: 'C',
      description: 'Bonafide certificates, fee receipts, and transcripts',
      avgServiceMinutes: 4.5,
    },
    {
      venueId: civic._id,
      name: 'Citizen Verification Desk',
      code: 'G',
      description: 'ID renewal and civic permit counter',
      avgServiceMinutes: 8.0,
    },
  ]);

  const [opdDept, labDept, tellerDept, loanDept, diningDept, campusDept, civicDept] =
    departments;

  const counters = await Counter.create([
    {
      venueId: hospital._id,
      departmentId: opdDept._id,
      name: 'Counter 1',
      counterNumber: 1,
      assignedEmployeeName: 'Dr. Siddharth Rao',
      serviceCategories: ['General OPD'],
      status: 'active',
    },
    {
      venueId: hospital._id,
      departmentId: opdDept._id,
      name: 'Counter 2',
      counterNumber: 2,
      assignedEmployeeId: demoEmployee._id,
      assignedEmployeeName: 'Dr. Meera Nair',
      serviceCategories: ['General OPD'],
      status: 'active',
    },
    {
      venueId: hospital._id,
      departmentId: opdDept._id,
      name: 'Counter 3',
      counterNumber: 3,
      assignedEmployeeName: 'Dr. Ananya Deshmukh',
      serviceCategories: ['General OPD'],
      status: 'active',
    },
    {
      venueId: hospital._id,
      departmentId: opdDept._id,
      name: 'Counter 4',
      counterNumber: 4,
      assignedEmployeeName: 'Dr. Kabir Joshi',
      serviceCategories: ['General OPD'],
      status: 'paused',
    },
    {
      venueId: hospital._id,
      departmentId: labDept._id,
      name: 'Lab Bay 1',
      counterNumber: 5,
      assignedEmployeeName: 'Nurse Priya Verma',
      serviceCategories: ['Diagnostics & Lab'],
      status: 'active',
    },
    {
      venueId: bank._id,
      departmentId: tellerDept._id,
      name: 'Teller Desk 1',
      counterNumber: 1,
      assignedEmployeeName: 'Neha Patwardhan',
      serviceCategories: ['Teller & Cash Services'],
      status: 'active',
    },
    {
      venueId: bank._id,
      departmentId: tellerDept._id,
      name: 'Teller Desk 2',
      counterNumber: 2,
      assignedEmployeeName: 'Vikram Menon',
      serviceCategories: ['Teller & Cash Services'],
      status: 'active',
    },
    {
      venueId: bank._id,
      departmentId: loanDept._id,
      name: 'Advisory Cabin 1',
      counterNumber: 3,
      assignedEmployeeName: 'Ritu Malhotra',
      serviceCategories: ['Loans & Advisory'],
      status: 'active',
    },
    {
      venueId: bistro._id,
      departmentId: diningDept._id,
      name: 'Host Stand 1',
      counterNumber: 1,
      assignedEmployeeName: 'Arjun Kapoor',
      serviceCategories: ['Main Dining Waitlist'],
      status: 'active',
    },
    {
      venueId: campus._id,
      departmentId: campusDept._id,
      name: 'Window 1',
      counterNumber: 1,
      assignedEmployeeName: 'Sunita Gokhale',
      serviceCategories: ['Registrar & Transcripts'],
      status: 'active',
    },
    {
      venueId: campus._id,
      departmentId: campusDept._id,
      name: 'Window 2',
      counterNumber: 2,
      assignedEmployeeName: 'Manish Tiwari',
      serviceCategories: ['Registrar & Transcripts'],
      status: 'active',
    },
    {
      venueId: civic._id,
      departmentId: civicDept._id,
      name: 'Service Desk 1',
      counterNumber: 1,
      assignedEmployeeName: 'Prakash More',
      serviceCategories: ['Citizen Verification Desk'],
      status: 'active',
    },
  ]);

  const queues = await Queue.create([
    {
      venueId: hospital._id,
      departmentId: opdDept._id,
      queueType: 'Standard',
      currentNumber: 38,
      lastIssuedNumber: 42,
      avgServiceMinutes: 5.5,
      operationalStatus: 'busy',
    },
    {
      venueId: hospital._id,
      departmentId: labDept._id,
      queueType: 'Standard',
      currentNumber: 12,
      lastIssuedNumber: 15,
      avgServiceMinutes: 7.0,
      operationalStatus: 'normal',
    },
    {
      venueId: bank._id,
      departmentId: tellerDept._id,
      queueType: 'Standard',
      currentNumber: 20,
      lastIssuedNumber: 25,
      avgServiceMinutes: 5.0,
      operationalStatus: 'busy',
    },
    {
      venueId: bank._id,
      departmentId: loanDept._id,
      queueType: 'Priority',
      currentNumber: 4,
      lastIssuedNumber: 6,
      avgServiceMinutes: 11.0,
      operationalStatus: 'normal',
    },
    {
      venueId: bistro._id,
      departmentId: diningDept._id,
      queueType: 'Standard',
      currentNumber: 8,
      lastIssuedNumber: 9,
      avgServiceMinutes: 8.5,
      operationalStatus: 'normal',
    },
    {
      venueId: campus._id,
      departmentId: campusDept._id,
      queueType: 'Standard',
      currentNumber: 14,
      lastIssuedNumber: 17,
      avgServiceMinutes: 4.5,
      operationalStatus: 'normal',
    },
    {
      venueId: civic._id,
      departmentId: civicDept._id,
      queueType: 'Standard',
      currentNumber: 30,
      lastIssuedNumber: 36,
      avgServiceMinutes: 8.0,
      operationalStatus: 'busy',
    },
  ]);

  const opdQueue = queues[0];
  const tellerQueue = queues[2];
  const diningQueue = queues[4];
  const campusQueue = queues[5];
  const civicQueue = queues[6];

  const now = new Date();
  const makeBookingAndToken = async ({
    venue,
    dept,
    queue,
    counter = null,
    userId = null,
    customerName,
    contactInfo,
    seq,
    status,
    waitMin,
    travelMin = 15,
    partySize = 1,
    bookedAgoMin = 20,
  }) => {
    const tokenNumber = `#${dept.code}-${String(seq).padStart(3, '0')}`;
    const bookedAt = new Date(now.getTime() - bookedAgoMin * 60000);
    const booking = await Booking.create({
      userId,
      customerName,
      contactInfo,
      venueId: venue._id,
      departmentId: dept._id,
      preferredDate: now,
      partySize,
      travelTimeMinutes: travelMin,
      status: status === 'Completed' ? 'completed' : 'confirmed',
    });

    const turnTime = new Date(now.getTime() + waitMin * 60000);
    const depTime = new Date(
      turnTime.getTime() - (travelMin + (venue.safetyBufferMinutes || 3)) * 60000
    );

    const token = await Token.create({
      tokenNumber,
      sequenceNumber: seq,
      bookingId: booking._id,
      userId,
      venueId: venue._id,
      departmentId: dept._id,
      queueId: queue._id,
      counterId: counter?._id || null,
      customerName,
      contactInfo,
      queueType: queue.queueType,
      partySize,
      status,
      bookedAt,
      calledAt: status === 'In Service' ? new Date(now.getTime() - 3 * 60000) : null,
      serviceStartedAt:
        status === 'In Service' ? new Date(now.getTime() - 2 * 60000) : null,
      completedAt:
        status === 'Completed' ? new Date(now.getTime() - 10 * 60000) : null,
      travelTimeMinutes: travelMin,
      estimatedWaitMinutes: waitMin,
      predictedTurnTime: turnTime,
      predictionConfidence: 92.4,
      predictionMae: 1.4,
      modelVersion: 'seed-initial',
      recommendedDepartureTime: depTime,
      qrPayload: JSON.stringify({
        tokenNumber,
        venueId: venue._id.toString(),
        departmentId: dept._id.toString(),
      }),
    });

    return token;
  };

  // Hospital OPD queue: #A-038 in service, #A-039..#A-041 waiting, #A-042 belongs to demoUser!
  const t38 = await makeBookingAndToken({
    venue: hospital,
    dept: opdDept,
    queue: opdQueue,
    counter: counters[1],
    customerName: 'Sneha Patil',
    contactInfo: '+91 98220 10038',
    seq: 38,
    status: 'In Service',
    waitMin: 0,
    bookedAgoMin: 35,
  });
  counters[1].currentTokenId = t38._id;
  await counters[1].save();

  await makeBookingAndToken({
    venue: hospital,
    dept: opdDept,
    queue: opdQueue,
    customerName: 'Karan Mehta',
    contactInfo: '+91 98220 10039',
    seq: 39,
    status: 'Approaching',
    waitMin: 3,
    bookedAgoMin: 30,
  });
  await makeBookingAndToken({
    venue: hospital,
    dept: opdDept,
    queue: opdQueue,
    customerName: 'Priya Nair',
    contactInfo: '+91 98220 10040',
    seq: 40,
    status: 'Approaching',
    waitMin: 6,
    bookedAgoMin: 26,
  });
  await makeBookingAndToken({
    venue: hospital,
    dept: opdDept,
    queue: opdQueue,
    customerName: 'Devika Joshi',
    contactInfo: '+91 98220 10041',
    seq: 41,
    status: 'Approaching',
    waitMin: 8,
    bookedAgoMin: 22,
  });
  const demoUserToken = await makeBookingAndToken({
    venue: hospital,
    dept: opdDept,
    queue: opdQueue,
    counter: counters[1],
    userId: demoUser._id,
    customerName: demoUser.name,
    contactInfo: demoUser.phone,
    seq: 42,
    status: 'Approaching',
    waitMin: 11,
    travelMin: 18,
    bookedAgoMin: 15,
  });

  // Add realistic waiting tokens for Bank, Bistro, Campus, Civic so Venue Cards show live queue load
  for (let s = 21; s <= 25; s++) {
    await makeBookingAndToken({
      venue: bank,
      dept: tellerDept,
      queue: tellerQueue,
      customerName: `Bank Guest ${s}`,
      contactInfo: `+91 98111 000${s}`,
      seq: s,
      status: 'Waiting',
      waitMin: (s - 20) * 3,
      bookedAgoMin: 26 - s,
    });
  }

  await makeBookingAndToken({
    venue: bistro,
    dept: diningDept,
    queue: diningQueue,
    customerName: 'Ishaan Verma',
    contactInfo: '+91 98333 11109',
    seq: 9,
    status: 'Waiting',
    waitMin: 5,
    partySize: 2,
    bookedAgoMin: 6,
  });

  for (let s = 15; s <= 17; s++) {
    await makeBookingAndToken({
      venue: campus,
      dept: campusDept,
      queue: campusQueue,
      customerName: `Student ${s}`,
      contactInfo: `student${s}@vit.edu`,
      seq: s,
      status: 'Waiting',
      waitMin: (s - 14) * 3,
      bookedAgoMin: 20 - s,
    });
  }

  for (let s = 31; s <= 36; s++) {
    await makeBookingAndToken({
      venue: civic,
      dept: civicDept,
      queue: civicQueue,
      customerName: `Citizen ${s}`,
      contactInfo: `+91 97000 200${s}`,
      seq: s,
      status: 'Waiting',
      waitMin: (s - 30) * 5,
      bookedAgoMin: 40 - s,
    });
  }

  // Seed historical QueueHistory & PredictionHistory for Admin Analytics
  const historyRows = [];
  const predRows = [];
  for (let i = 0; i < 42; i++) {
    const hour = 9 + (i % 10);
    const peopleAhead = 2 + (i % 8);
    const activeCounters = i % 3 === 0 ? 2 : 3;
    const avgSvc = 5.5;
    const predicted = Math.round((peopleAhead * avgSvc) / activeCounters + (hour >= 11 && hour <= 13 ? 3 : 0));
    const actual = Math.max(1, predicted + ((i % 5) - 2));
    const recordedAt = new Date(now.getTime() - (i + 1) * 3600000);

    historyRows.push({
      venueId: hospital._id,
      departmentId: opdDept._id,
      counterId: counters[i % 3]._id,
      queueLengthAtArrival: peopleAhead + 2,
      peopleAheadAtArrival: peopleAhead,
      activeCounters,
      avgServiceMinutes: avgSvc,
      hourOfDay: hour,
      dayOfWeek: (recordedAt.getDay() + 6) % 7,
      venueCategory: hospital.category,
      operationalStatus: hour >= 11 && hour <= 13 ? 'busy' : 'normal',
      predictedWaitMinutes: predicted,
      actualWaitMinutes: actual,
      actualServiceMinutes: 5 + (i % 3),
      recordedAt,
      isSynthetic: false,
    });

    predRows.push({
      venueId: hospital._id,
      departmentId: opdDept._id,
      predictedWaitMinutes: predicted,
      actualWaitMinutes: actual,
      absoluteError: Math.abs(predicted - actual),
      confidence: 91 + (i % 5),
      modelVersion: 'seed-historical',
    });
  }
  await QueueHistory.insertMany(historyRows);
  await PredictionHistory.insertMany(predRows);

  await Notification.create([
    {
      userId: demoUser._id,
      tokenId: demoUserToken._id,
      venueId: hospital._id,
      type: 'booking_confirmed',
      title: `Token ${demoUserToken.tokenNumber} Confirmed`,
      message: `Your virtual token for General OPD at City Care Multispecialty Hospital is active.`,
    },
    {
      userId: demoUser._id,
      tokenId: demoUserToken._id,
      venueId: hospital._id,
      type: 'token_approaching',
      title: 'Turn Approaching Soon',
      message: `3 people ahead of you for Token ${demoUserToken.tokenNumber}. Smart Turn Alert is monitoring your departure window.`,
    },
  ]);

  console.log('[Seed] Demo data seeded successfully.');
}
