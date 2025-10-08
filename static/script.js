document.addEventListener('DOMContentLoaded', () => {
    // --- Socket.IO Connection Setup ---
    const socket = io(); // automatically connects to the server that served the page

    let hasVoted = false;
    let myVote = null;

    // --- ADDITION 1: Check session storage on page load ---
    // This restores the user's voting state if they refresh the page.
    const savedVote = sessionStorage.getItem('pollVote');
    if (savedVote) {
        const voteData = JSON.parse(savedVote);
        hasVoted = true;
        myVote = voteData.myVote;
    }
    // -----------------------------------------------------------

    const statusIndicator = document.getElementById('status-indicator');
    const questionDisplay = document.getElementById('poll-question-display');
    const optionsContainer = document.getElementById('poll-options-container');
    const totalVotesDisplay = document.getElementById('total-votes');

    // --- Connection Events ---
    socket.on('connect', () => {
        console.log('Socket.IO connection established.');
        statusIndicator.className = 'absolute top-4 right-4 w-4 h-4 rounded-full bg-green-500';
        statusIndicator.title = 'Connected';
    });

    socket.on('disconnect', () => {
        console.log('Socket.IO disconnected.');
        statusIndicator.className = 'absolute top-4 right-4 w-4 h-4 rounded-full bg-red-500';
        statusIndicator.title = 'Disconnected';
    });

    // --- Poll Updates from Server ---
    socket.on('poll_update', (pollData) => {
        renderPoll(pollData);
    });

    // --- Send Events to Server ---
    function sendVote(option) {
        socket.emit('submit_vote', option);
    }

    function createPoll(data) {
        socket.emit('create_poll', data);
    }

    // --- Rendering Logic ---
    function renderPoll(pollData) {
        questionDisplay.textContent = pollData.question;
        optionsContainer.innerHTML = '';

        const options = pollData.options || {};
        const totalVotes = Object.values(options).reduce((sum, count) => sum + count, 0);
        totalVotesDisplay.textContent = `Total Votes: ${totalVotes}`;

        if (hasVoted) renderResults(options, totalVotes);
        else renderVotingOptions(options);
    }

    function renderVotingOptions(options) {
        Object.keys(options).forEach(optionKey => {
            const button = document.createElement('button');
            button.className = "w-full text-left bg-gray-100 dark:bg-gray-700 p-3 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-gray-800 transition-all";
            button.textContent = optionKey;
            button.onclick = () => {
                hasVoted = true;
                myVote = optionKey;

                // --- ADDITION 2: Save the vote to session storage ---
                sessionStorage.setItem('pollVote', JSON.stringify({ myVote: optionKey }));
                // -----------------------------------------------------

                sendVote(optionKey);
            };
            optionsContainer.appendChild(button);
        });
    }

    function renderResults(options, totalVotes) {
        Object.entries(options).forEach(([optionKey, votes]) => {
            const percentage = totalVotes > 0 ? ((votes / totalVotes) * 100).toFixed(1) : 0;

            const resultWrapper = document.createElement('div');
            resultWrapper.className = `p-3 rounded-lg border border-gray-200 dark:border-gray-700 transition-all ${optionKey === myVote ? 'option-glow border-blue-500' : ''}`;

            const labelContainer = document.createElement('div');
            labelContainer.className = 'flex justify-between items-center mb-1';

            const optionLabel = document.createElement('span');
            optionLabel.className = 'font-semibold';
            optionLabel.textContent = optionKey;

            const voteInfo = document.createElement('span');
            voteInfo.className = 'text-sm text-gray-600 dark:text-gray-400';
            voteInfo.textContent = `${votes} votes (${percentage}%)`;

            labelContainer.appendChild(optionLabel);
            labelContainer.appendChild(voteInfo);

            const barBackground = document.createElement('div');
            barBackground.className = 'w-full bg-gray-200 dark:bg-gray-700 rounded-full h-4 overflow-hidden';

            const barForeground = document.createElement('div');
            barForeground.className = 'h-full bg-blue-500 rounded-full bar-animation';
            barForeground.style.width = `${percentage}%`;

            barBackground.appendChild(barForeground);
            resultWrapper.appendChild(labelContainer);
            resultWrapper.appendChild(barBackground);
            optionsContainer.appendChild(resultWrapper);
        });
    }

    // --- Admin Panel Logic ---
    const optionsContainerAdmin = document.getElementById('options-container');
    const addOptionBtn = document.getElementById('add-option-btn');
    const broadcastPollBtn = document.getElementById('broadcast-poll-btn');
    const pollQuestionInput = document.getElementById('poll-question');

    function createOptionInput() {
        const inputId = `option-${optionsContainerAdmin.children.length + 1}`;
        const div = document.createElement('div');
        div.className = 'flex items-center space-x-2';
        div.innerHTML = `
            <input type="text" id="${inputId}" class="block w-full bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600 rounded-md shadow-sm p-2 text-sm" placeholder="Enter option">
            <button class="remove-option-btn text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300">&times;</button>
        `;
        div.querySelector('.remove-option-btn').onclick = () => div.remove();
        optionsContainerAdmin.appendChild(div);
    }

    addOptionBtn.onclick = createOptionInput;

    broadcastPollBtn.onclick = () => {
        const question = pollQuestionInput.value.trim();
        const options = Array.from(optionsContainerAdmin.querySelectorAll('input'))
            .map(input => input.value.trim())
            .filter(val => val !== '');

        if (question && options.length >= 2) {
            createPoll({ question, options });
            hasVoted = false;
            myVote = null;
            
            // --- ADDITION 3: Clear session storage for the new poll ---
            sessionStorage.removeItem('pollVote');
            // ----------------------------------------------------------

        } else {
            alert('Please provide a question and at least two non-empty options.');
        }
    };

    // Initial setup
    createOptionInput();
    createOptionInput();
});