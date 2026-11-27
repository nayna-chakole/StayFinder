import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function Footer() {

  return (
    <footer className="bg-gray-50 border-t border-gray-200 mt-auto text-gray-600">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 sm:gap-12 mb-10 text-xs">
          {/* Support */}
          <div>
            <h4 className="font-bold text-gray-950 text-sm mb-3.5 tracking-tight">Support</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/search" className="hover:text-gray-950 transition">
                  Help Centre
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-gray-950 transition">
                  StayCover Guest Protection
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-gray-950 transition">
                  Cancellation Options
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-gray-950 transition">
                  Anti-discrimination
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-gray-950 transition">
                  Disability Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Hosting */}
          <div>
            <h4 className="font-bold text-gray-950 text-sm mb-3.5 tracking-tight">Hosting</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/register?role=host&redirect=/host/dashboard" className="hover:text-gray-950 transition">
                  StayFinder your home
                </Link>
              </li>
              <li>
                <Link to="/register?role=host" className="hover:text-gray-950 transition">
                  StayCover for Hosts
                </Link>
              </li>
              <li>
                <Link to="/register?role=host" className="hover:text-gray-950 transition">
                  Hosting Resources
                </Link>
              </li>
              <li>
                <Link to="/register?role=host" className="hover:text-gray-950 transition">
                  Community Forum
                </Link>
              </li>
              <li>
                <Link to="/register?role=host" className="hover:text-gray-950 transition">
                  Host Responsibly
                </Link>
              </li>
            </ul>
          </div>

          {/* StayFinder */}
          <div>
            <h4 className="font-bold text-gray-950 text-sm mb-3.5 tracking-tight">StayFinder</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/" className="hover:text-gray-950 transition">
                  About StayFinder
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-gray-950 transition">
                  Verified Stays
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-gray-950 transition">
                  Careers & Newsroom
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-gray-950 transition">
                  Investor Relations
                </Link>
              </li>
              <li>
                <Link to="/" className="hover:text-gray-950 transition">
                  Sustainable Tourism
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-4">
          <div className="flex items-center space-x-2">
            <div className="w-5 h-5 rounded-md bg-[#FF385C] flex items-center justify-center text-white">
              <Compass className="w-3.5 h-3.5 stroke-[2.2]" />
            </div>
            <span>© {new Date().getFullYear()} StayFinder, Inc. All rights reserved.</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center space-x-4">
              <span className="hover:text-gray-950 cursor-pointer transition">Privacy</span>
              <span>·</span>
              <span className="hover:text-gray-950 cursor-pointer transition">Terms</span>
              <span>·</span>
              <span className="hover:text-gray-950 cursor-pointer transition">Sitemap</span>
              <span>·</span>
              <span className="hover:text-gray-950 cursor-pointer transition">Company Details</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
