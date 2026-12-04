import { NextRequest, NextResponse } from 'next/server';
import { getCourseIndex } from '@/lib/course-catalog';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const lat = params.get('lat');
  const lon = params.get('lon');
  const index = getCourseIndex();

  if (lat !== null || lon !== null) {
    const latitude = Number(lat);
    const longitude = Number(lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json({ error: 'Invalid coordinates.' }, { status: 400 });
    }
    return NextResponse.json(index.nearest(latitude, longitude));
  }

  const query = params.get('q') ?? '';
  return NextResponse.json(index.search(query));
}
