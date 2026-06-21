import time
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Simple in-memory cache
# Format: { 'data': [...], 'timestamp': 0.0 }
_cache = {
    'data': None,
    'timestamp': 0.0
}
CACHE_DURATION = 600  # 10 minutes in seconds

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
    
    # Fetch feed
    response = requests.get(url, headers=headers, timeout=15)
    response.raise_for_status()
    
    # Parse Atom Feed using ElementTree
    # Note: Atom namespace is http://www.w3.org/2005/Atom
    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    parsed_entries = []
    
    # Find all <entry> tags
    for entry in root.findall('atom:entry', ns):
        title_elem = entry.find('atom:title', ns)
        id_elem = entry.find('atom:id', ns)
        updated_elem = entry.find('atom:updated', ns)
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        if link_elem is None:
            link_elem = entry.find("atom:link", ns)
            
        content_elem = entry.find('atom:content', ns)
        
        date_str = title_elem.text.strip() if title_elem is not None else "Unknown Date"
        entry_id = id_elem.text.strip() if id_elem is not None else ""
        updated_str = updated_elem.text.strip() if updated_elem is not None else ""
        link_url = link_elem.attrib.get('href', '').strip() if link_elem is not None else ""
        content_html = content_elem.text if content_elem is not None else ""
        
        # Parse html content inside entry
        soup = BeautifulSoup(content_html, 'html.parser')
        
        # Find all h3 tags (these denote update types: Feature, Announcement, Issue, etc.)
        h3_tags = soup.find_all('h3')
        
        if not h3_tags:
            # If no h3 headings, treat the entire block as a single generic update
            text_content = soup.get_text().strip()
            # Clean up extra spaces
            text_content = " ".join(text_content.split())
            parsed_entries.append({
                'id': entry_id,
                'date': date_str,
                'updated_timestamp': updated_str,
                'link': link_url,
                'type': 'General',
                'content_html': content_html,
                'text_content': text_content
            })
        else:
            for idx, h3 in enumerate(h3_tags):
                update_type = h3.get_text().strip()
                
                # Gather siblings until the next h3 tag
                siblings = []
                curr = h3.next_sibling
                while curr and curr.name != 'h3':
                    # Avoid appending empty/whitespace-only elements to keep it clean, 
                    # but keep tags and text content
                    siblings.append(curr)
                    curr = curr.next_sibling
                
                # Construct HTML and text representation for this specific segment
                segment_soup = BeautifulSoup('', 'html.parser')
                for sib in siblings:
                    segment_soup.append(sib)
                
                segment_html = str(segment_soup).strip()
                segment_text = segment_soup.get_text().strip()
                segment_text = " ".join(segment_text.split())
                
                # Combine Date and Type for unique sub-entry ID
                sub_id = f"{entry_id}_{idx}"
                
                parsed_entries.append({
                    'id': sub_id,
                    'date': date_str,
                    'updated_timestamp': updated_str,
                    'link': link_url,
                    'type': update_type,
                    'content_html': segment_html,
                    'text_content': segment_text
                })
                
    return parsed_entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Check if cache is valid
    if not force_refresh and _cache['data'] is not None and (current_time - _cache['timestamp'] < CACHE_DURATION):
        return jsonify({
            'source': 'cache',
            'cached_at': _cache['timestamp'],
            'data': _cache['data']
        })
        
    try:
        data = fetch_and_parse_feed()
        _cache['data'] = data
        _cache['timestamp'] = current_time
        return jsonify({
            'source': 'network',
            'cached_at': current_time,
            'data': data
        })
    except Exception as e:
        # If network fails but cache exists, fall back to cache
        if _cache['data'] is not None:
            return jsonify({
                'source': 'cache_fallback',
                'error': str(e),
                'cached_at': _cache['timestamp'],
                'data': _cache['data']
            })
        return jsonify({
            'error': f"Failed to retrieve release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Run locally
    app.run(host='127.0.0.1', port=5000, debug=True)
