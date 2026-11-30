import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { verifyAuth } from '@/lib/authGuard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /api/admin/courses
 * List every course for the administrator.
 */
export async function GET(req: NextRequest) {
  const auth = await verifyAuth(req, { requiredRole: 'admin' });
  if (!auth.success) return auth.response;

  try {
    const { db } = await connectToDatabase();
    const courses = await db.collection('courses').find({}).sort({ createdAt: -1 }).toArray();
    return NextResponse.json({ success: true, courses });
  } catch (err) {
    console.error('API GET /admin/courses error:', err);
    return NextResponse.json({ success: false, message: 'Error retrieving courses.' }, { status: 500 });
  }
}

/**
 * POST /api/admin/courses
 * Create a course in the same database used by the serverless admin dashboard.
 */
export async function POST(req: NextRequest) {
  const auth = await verifyAuth(req, { requiredRole: 'admin' });
  if (!auth.success) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const {
      title,
      category,
      shortDescription,
      fullDescription,
      durationDays,
      totalClasses,
      price,
      regularPrice,
      whatsappGroupLink,
      instructor,
      syllabus,
    } = body;

    if (!title || !shortDescription || !fullDescription || !price) {
      return NextResponse.json(
        { success: false, message: 'Please provide course title, description, and price.' },
        { status: 400 }
      );
    }

    const normalizedTitle = String(title).trim();
    const slug = `${normalizedTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '')}-${Math.floor(Math.random() * 1000)}`;
    const courseDurationDays = Number(durationDays) || 30;
    const coursePrice = Number(price);
    const now = new Date();
    const course = {
      title: normalizedTitle,
      slug,
      category: category || 'Civil Engineering & Real Estate',
      courseCode: '01',
      sessionNumber: '02',
      shortDescription: String(shortDescription).trim(),
      fullDescription: String(fullDescription).trim(),
      durationDays: courseDurationDays,
      totalClasses: Number(totalClasses) || 8,
      price: coursePrice,
      regularPrice: Number(regularPrice) || coursePrice * 2,
      whatsappGroupLink: whatsappGroupLink || 'https://chat.whatsapp.com/sample',
      instructor: instructor || {
        name: 'Engr. Md Abdul Mazid',
        designation: 'Senior Civil Engineer (BUET)',
        bio: 'Practicing engineer with over a decade of hands-on real estate project execution experience across Bangladesh.',
      },
      syllabus: Array.isArray(syllabus) ? syllabus : [],
      videos: [],
      liveClasses: [],
      tasks: [],
      notices: [],
      demoVideoUrl: '',
      demoVideoTitle: '',
      demoVideoDescription: '',
      batchStartDate: 'Starting Soon',
      batchSchedule: 'Fri & Sat (8:30 PM - 10:30 PM)',
      isActive: true,
      expiresAt: new Date(now.getTime() + courseDurationDays * 24 * 60 * 60 * 1000),
      createdAt: now,
    };

    const { db } = await connectToDatabase();
    const result = await db.collection('courses').insertOne(course);
    const newCourse = { ...course, _id: result.insertedId };

    return NextResponse.json(
      { success: true, message: 'Course created successfully.', course: newCourse },
      { status: 201 }
    );
  } catch (err) {
    console.error('API POST /admin/courses error:', err);
    return NextResponse.json({ success: false, message: 'Error creating course.' }, { status: 500 });
  }
}
