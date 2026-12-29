import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../../../lib/clave-jwt';
import prisma from '../../../lib/prisma';

interface DecodedToken {
  username: string;
  isAdmin: boolean;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    // Verify JWT token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No authorization token' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET) as DecodedToken;

    // Only admin can view all robots
    if (!decoded.isAdmin) {
      return res.status(403).json({ message: 'Access denied' });
    }

    console.log(`📊 Loading all robots from database...`);

    // Get all robots from database (pending OR approved), excluding deleted
    const allRobots = await prisma.robotSubmission.findMany({
      where: {
        status: { in: ['pending', 'approved'] },
      },
      orderBy: { submittedAt: 'desc' },
    });

    console.log(`✓ Found ${allRobots.length} robots (${allRobots.filter(r => r.status === 'pending').length} pending, ${allRobots.filter(r => r.status === 'approved').length} approved)`);

    return res.status(200).json({
      message: 'Robots loaded',
      data: allRobots,
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    console.error('Get all robots error:', error);
    return res.status(500).json({
      message: 'Error loading robots',
      error: process.env.NODE_ENV === 'development' ? String(error) : undefined,
    });
  }
}
